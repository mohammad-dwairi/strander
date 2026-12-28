use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use serde::Serialize;
use serde_json::{Map, Value, json};
use strander_core::github::GitHub;
use strander_core::local::LocalError;
use strander_core::records::{AppName, Records};
use strander_core::values::Id;
use time::OffsetDateTime;
use tokio::sync::{OnceCell, watch};
use tokio::task;
use tokio::time::timeout;
use ts_rs::TS;

use crate::access::{Access, AllowedApp, COVERS, Helper, WaitingApp, agent_name, is_of};
use crate::actions::{
    self, Action, Around, AskPerson, ClaimTicket, Done, GivenStatus, Refusal, ReleaseTicket,
    ReportStatus, WaitForAnswer,
};
use crate::claims::{Claim, Claims};
use crate::door::Door;
use crate::open::OpenNow;
use crate::sessions::{Agent, AgentStatus, Answer, AnswerState, Session};
use crate::wire::Beginning;

/// For how long the page waits for something new before it asks again.
const LONGEST_WATCH: Duration = Duration::from_secs(25);
/// For how long an app waits for the person, whatever it says that it can.
const LONGEST_PATIENCE: Duration = Duration::from_secs(1800);
/// How many apps that finished and went stay in sight.
const MOST_FINISHED: usize = 5;
const MOST_CHOICES: usize = 6;
/// How many agents of one connection are told apart.
const MOST_AGENTS: usize = 50;

/// The apps that use Strander, and what the person allowed them. Clones are the same one.
#[derive(Clone)]
pub struct Agents(Arc<Shared>);

struct Shared {
    records: Records,
    github: GitHub,
    data_folder: PathBuf,
    helper: Helper,
    is_started: OnceCell<()>,
    /// Held while access is changed, so that what is on the disk and what is open go together.
    changing: tokio::sync::Mutex<Option<Door>>,
    state: Mutex<State>,
    /// Counts what the person can see change.
    version: watch::Sender<u32>,
}

#[derive(Default)]
struct State {
    access: Access,
    open: Option<OpenNow>,
    sessions: Vec<Session>,
    claims: Claims,
    /// The apps that the person has not decided about, and which connection asks.
    waiting: Vec<(Id, AppName)>,
    /// The connections that the person refused.
    refused: Vec<Id>,
    /// Counts what apps changed in the records.
    changes: u32,
}

/// All that the page shows of AI access.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AgentsState {
    /// Changes with everything below.
    pub version: u32,
    /// Changes when an app changed something in the records.
    pub changes: u32,
    pub is_on: bool,
    pub helper: Helper,
    pub allowed: Vec<AllowedApp>,
    /// The apps that want to use Strander, for the person to decide.
    pub waiting: Vec<WaitingApp>,
    /// The apps that did something, the last one first.
    pub agents: Vec<Agent>,
    /// The tickets that they have taken.
    pub claims: Vec<Claim>,
}

/// Why AI access could not be changed.
#[derive(Debug, thiserror::Error)]
pub enum AccessError {
    #[error("What is allowed could not be read or written: {0}")]
    File(#[from] LocalError),
    #[error("Strander cannot be reached by other apps: {0}")]
    NoDoor(std::io::Error),
}

/// The connection of one app. It is gone when this is dropped.
pub(crate) struct Connection {
    agents: Agents,
    pub(crate) id: Id,
    app: AppName,
    patience: Duration,
}

/// What the person has open, for one app.
#[derive(Default)]
struct OpenFor {
    open: Option<OpenNow>,
    /// Whether something is open that the app may not know of.
    is_kept_back: bool,
}

/// Who asks for something by a connection: the app, or one of its agents.
struct Caller {
    /// The session of it.
    id: Id,
    /// The name under which everything is done.
    app: AppName,
}

impl Agents {
    /// The apps that use `records`, which are in `data_folder`.
    pub fn new(records: Records, github: GitHub, data_folder: &Path, helper: Helper) -> Self {
        Self(Arc::new(Shared {
            records,
            github,
            data_folder: data_folder.to_owned(),
            helper,
            is_started: OnceCell::new(),
            changing: tokio::sync::Mutex::new(None),
            state: Mutex::default(),
            version: watch::Sender::new(1),
        }))
    }

    /// Reads what the person allowed, and lets apps connect if they said so. Everything else here does that first.
    pub async fn start(&self) {
        let start = async || {
            let access = match self.blocking(Access::read).await {
                Ok(access) => access,
                Err(error) => {
                    log::error!("AI access is off, because what was allowed is not known: {error}");
                    return;
                }
            };
            let is_on = access.is_on;
            self.state().access = access;
            if is_on {
                let mut door = self.0.changing.lock().await;
                match Door::open(self.clone()).await {
                    Ok(open) => *door = Some(open),
                    Err(error) => log::error!("No app can reach Strander: {error}"),
                }
            }
            self.changed();
        };
        self.0.is_started.get_or_init(start).await;
    }

    pub async fn look(&self) -> AgentsState {
        self.start().await;
        self.snapshot()
    }

    /// Waits until something is not as in the version `since`, and not for ever.
    pub async fn watch(&self, since: u32) -> AgentsState {
        self.start().await;
        let mut version = self.0.version.subscribe();
        // Either way what is there now is right.
        timeout(LONGEST_WATCH, version.wait_for(|now| *now != since))
            .await
            .ok();
        self.snapshot()
    }

    /// Lets apps connect, or ends every connection.
    ///
    /// # Errors
    ///
    /// Fails when it cannot be kept, or when no app could reach Strander.
    pub async fn turn(&self, is_on: bool) -> Result<AgentsState, AccessError> {
        self.start().await;
        let mut door = self.0.changing.lock().await;
        if is_on && door.is_none() {
            let open = Door::open(self.clone())
                .await
                .map_err(AccessError::NoDoor)?;
            self.keep(|access| access.is_on = true).await?;
            *door = Some(open);
        } else if !is_on {
            self.keep(|access| access.is_on = false).await?;
            // Whoever is connected goes with it.
            *door = None;
            let mut state = self.state();
            state.waiting.clear();
            state.sessions.clear();
            state.claims.end_all();
        }
        self.changed();
        Ok(self.snapshot())
    }

    /// Takes what the person says about an app that waits, and whether it can use Personal too.
    ///
    /// # Errors
    ///
    /// Fails when it cannot be kept.
    pub async fn decide(
        &self,
        app: AppName,
        is_allowed: bool,
        uses_personal: bool,
    ) -> Result<AgentsState, AccessError> {
        self.start().await;
        let _changing = self.0.changing.lock().await;
        // Nobody is allowed who does not ask: the person decides about what they see.
        if is_allowed && self.state().waiting.iter().any(|(_, waits)| *waits == app) {
            let allowed_at = OffsetDateTime::now_utc();
            let name = app.clone();
            self.keep(|access| {
                access.forget(&name);
                access.allowed.push(AllowedApp {
                    name,
                    allowed_at,
                    covers: COVERS,
                    uses_personal,
                });
            })
            .await?;
        } else if !is_allowed {
            // Who may not do all of it may do nothing, also not what was allowed before.
            self.keep(|access| access.forget(&app)).await?;
        }
        let mut state = self.state();
        let (decided, waiting) =
            (state.waiting.drain(..)).partition::<Vec<_>, _>(|(_, waits)| *waits == app);
        state.waiting = waiting;
        if !is_allowed {
            state
                .refused
                .extend(decided.into_iter().map(|(connection, _)| connection));
        }
        drop(state);
        self.changed();
        Ok(self.snapshot())
    }

    /// Lets an app that is allowed use Personal, or keeps it from that. It holds for the next thing that the app asks for.
    ///
    /// # Errors
    ///
    /// Fails when it cannot be kept.
    pub async fn allow_personal(
        &self,
        app: &AppName,
        uses_personal: bool,
    ) -> Result<AgentsState, AccessError> {
        self.start().await;
        let _changing = self.0.changing.lock().await;
        self.keep(|access| {
            for allowed in access.allowed.iter_mut().filter(|one| one.name == *app) {
                allowed.uses_personal = uses_personal;
            }
        })
        .await?;
        self.changed();
        Ok(self.snapshot())
    }

    /// Takes back that an app is allowed. It has to ask again.
    ///
    /// # Errors
    ///
    /// Fails when it cannot be kept.
    pub async fn forget(&self, app: &AppName) -> Result<AgentsState, AccessError> {
        self.start().await;
        let _changing = self.0.changing.lock().await;
        self.keep(|access| access.forget(app)).await?;
        for session in &mut self.state().sessions {
            if is_of(&session.agent.app, app) {
                session.is_shown = false;
            }
        }
        self.changed();
        Ok(self.snapshot())
    }

    /// Gives an agent the answer of the person. An answer that comes too late does nothing.
    pub fn answer(&self, answer: &Answer) {
        let is_taken = (self.state().sessions.iter_mut()).any(|session| session.answer(answer));
        if is_taken {
            self.changed();
        }
    }

    /// Takes an agent out of sight, until it does something again.
    pub fn dismiss(&self, agent: Id) {
        let mut state = self.state();
        state
            .sessions
            .retain(|session| session.agent.id != agent || session.agent.is_here);
        for session in &mut state.sessions {
            if session.agent.id == agent {
                session.is_shown = false;
            }
        }
        drop(state);
        self.changed();
    }

    pub fn note_open(&self, open: OpenNow) {
        self.state().open = Some(open);
    }

    fn snapshot(&self) -> AgentsState {
        let version = *self.0.version.borrow();
        let state = self.state();
        let mut agents: Vec<_> = (state.sessions.iter())
            .filter(|session| session.is_shown)
            .map(|session| session.agent.clone())
            .collect();
        agents.sort_by_key(|agent| std::cmp::Reverse(agent.at));
        let mut waiting: Vec<WaitingApp> = Vec::new();
        for (_, name) in &state.waiting {
            if !waiting.iter().any(|app| app.name == *name) {
                waiting.push(WaitingApp {
                    name: name.clone(),
                    covered: state.access.covered(name),
                    used_personal: state.access.uses_personal(name),
                });
            }
        }
        AgentsState {
            version,
            changes: state.changes,
            is_on: state.access.is_on,
            helper: self.0.helper.clone(),
            allowed: state.access.allowed.clone(),
            waiting,
            agents,
            claims: state.claims.all(),
        }
    }

    fn state(&self) -> MutexGuard<'_, State> {
        // Each change of it is whole, so it is right also after a panic elsewhere.
        self.0.state.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn changed(&self) {
        self.0
            .version
            .send_modify(|version| *version = version.wrapping_add(1));
    }

    /// Changes what is allowed, on the disk first. Whoever calls it holds `changing`.
    async fn keep(&self, change: impl FnOnce(&mut Access)) -> Result<(), LocalError> {
        // What a newer Strander wrote, or what is damaged, is not written over.
        let mut access = self.blocking(Access::read).await?;
        change(&mut access);
        let written = access.clone();
        self.blocking(move |folder| written.write(folder)).await?;
        self.state().access = access;
        Ok(())
    }

    async fn blocking<T: Send + 'static>(
        &self,
        work: impl FnOnce(&Path) -> Result<T, LocalError> + Send + 'static,
    ) -> Result<T, LocalError> {
        let folder = self.0.data_folder.clone();
        task::spawn_blocking(move || work(&folder))
            .await
            .unwrap_or_else(|error| Err(LocalError::Io(std::io::Error::other(error))))
    }

    #[cfg(unix)]
    pub(crate) fn data_folder(&self) -> &Path {
        &self.0.data_folder
    }

    #[cfg(unix)]
    pub(crate) fn connect(&self, app: AppName, patience: Duration) -> Connection {
        Connection {
            agents: self.clone(),
            id: Id::new(),
            app,
            patience: patience.min(LONGEST_PATIENCE),
        }
    }
}

#[cfg_attr(not(unix), expect(dead_code, reason = "no app connects there"))]
impl Connection {
    /// What the AI is told at its start, when the person allowed the app already. They are not asked for it and see nothing of
    /// it, because every session of the app begins so, whatever it is about.
    pub(crate) async fn begin(&self, folder: &Path) -> Option<Beginning> {
        if !self.agents.state().access.has(&self.app) {
            return None;
        }
        let claims = self.agents.state().claims.by_ticket();
        match actions::begin(
            &self.records(&self.app),
            &claims,
            folder,
            self.uses_personal(),
        )
        .await
        {
            Ok(beginning) => Some(beginning),
            Err(refusal) => {
                log::warn!("An app got no overview at its start: {}", refusal.0);
                None
            }
        }
    }

    /// Does what the app asked for, once the person allows it, and gives the words for its AI.
    pub(crate) async fn call(
        &self,
        action: &str,
        mut arguments: Map<String, Value>,
    ) -> Result<String, Refusal> {
        let agent = arguments.remove(actions::AGENT);
        let action = Action::parse(action, arguments)?;
        self.wait_until_allowed().await?;
        let caller = self.caller(agent)?;
        self.with_session(&caller, Session::note_call);
        self.agents.changed();
        match action {
            Action::ReportStatus(says) => self.report(&caller, says).await,
            Action::AskPerson(asks) => self.ask(&caller, asks).await,
            Action::WaitForAnswer(WaitForAnswer { question }) => {
                let id = Id::parse(&question)
                    .ok_or_else(|| Refusal::new("`question` is not the id of a question."))?;
                self.wait_for_answer(&caller, id).await
            }
            Action::ClaimTicket(takes) => {
                let done = self.claim(&caller, takes).await?;
                Ok(self.note(&caller, done))
            }
            Action::ReleaseTicket(takes) => {
                let done = self.release(&caller, takes).await?;
                Ok(self.note(&caller, done))
            }
            action => {
                let OpenFor { open, is_kept_back } = self.open().await;
                let claims = self.agents.state().claims.by_ticket();
                let around = Around {
                    open: open.as_ref(),
                    is_kept_back,
                    uses_personal: self.uses_personal(),
                    app: &self.app,
                    claims: &claims,
                    github: &self.agents.0.github,
                };
                let done = actions::run(&self.records(&caller.app), &around, action).await?;
                for ticket in &done.finished {
                    if self.agents.state().claims.end(*ticket) {
                        self.agents.changed();
                    }
                }
                Ok(self.note(&caller, done))
            }
        }
    }

    /// Notes what was changed, for the person to see, and gives the words for the AI.
    fn note(&self, caller: &Caller, done: Done) -> String {
        if done.is_change {
            self.with_session(caller, |session| session.agent.about = done.about);
            let mut state = self.agents.state();
            state.changes = state.changes.wrapping_add(1);
            drop(state);
            self.agents.changed();
        }
        done.value.to_string()
    }

    /// The agent that calls, which is a new one with the first call under its name.
    fn caller(&self, agent: Option<Value>) -> Result<Caller, Refusal> {
        let app = match agent {
            None | Some(Value::Null) => self.app.clone(),
            Some(agent) => (agent.as_str())
                .and_then(|agent| agent_name(&self.app, agent))
                .ok_or_else(|| {
                    Refusal::new("`agent` is a short name in one line, such as Tester.")
                })?,
        };
        let mut state = self.agents.state();
        let mut own = (state.sessions.iter()).filter(|session| session.connection == self.id);
        if let Some(known) = own.clone().find(|session| session.agent.app == app) {
            let id = known.agent.id;
            return Ok(Caller { id, app });
        }
        if own.by_ref().count() >= MOST_AGENTS {
            return Err(Refusal::new(
                "Too many agents gave a name here. Use the name of one that finished.",
            ));
        }
        let session = Session::new(self.id, app.clone());
        let id = session.agent.id;
        state.sessions.push(session);
        Ok(Caller { id, app })
    }

    async fn claim(&self, caller: &Caller, takes: ClaimTicket) -> Result<Done, Refusal> {
        let records = self.records(&caller.app);
        let OpenFor { open, .. } = self.open().await;
        let (at, ticket) = actions::find_ticket(&records, open.as_ref(), &takes.ticket).await?;
        // The person can have moved it there, and then nobody has it any more.
        if actions::is_done(&records, at, ticket).await? {
            self.agents.state().claims.end(ticket);
        }
        // It is taken before it is looked at, so that only one of two that ask at once goes on.
        let taken = (self.agents.state().claims).take(ticket, self.id, &caller.app);
        if let Err(holder) = taken {
            return Err(Refusal(format!(
                "{} has this ticket. Take another one. When several agents of yours work here, each gives its own name as `agent`.",
                holder.as_str()
            )));
        }
        let claimed = actions::claim(&records, at, ticket, takes.resume.unwrap_or(false)).await;
        if claimed.is_err() {
            self.agents.state().claims.end(ticket);
        }
        claimed
    }

    async fn release(&self, caller: &Caller, takes: ReleaseTicket) -> Result<Done, Refusal> {
        let records = self.records(&caller.app);
        let OpenFor { open, .. } = self.open().await;
        let (at, ticket) = actions::find_ticket(&records, open.as_ref(), &takes.ticket).await?;
        let holder = self.agents.state().claims.holder(ticket).cloned();
        match holder {
            Some(holder) if is_of(&holder, &self.app) => {}
            Some(holder) => {
                return Err(Refusal(format!(
                    "{} has this ticket, and only that app gives it back.",
                    holder.as_str()
                )));
            }
            None => return Err(Refusal::new("Nobody has this ticket.")),
        }
        let done = actions::release(&records, at, ticket, takes.column.as_deref()).await?;
        self.agents.state().claims.end(ticket);
        Ok(done)
    }

    /// The records as whoever asks may see them. What the person says of Personal is about the app, whichever of its agents it is.
    fn records(&self, by: &AppName) -> Records {
        let records = self.agents.0.records.for_app(by.clone());
        match self.uses_personal() {
            true => records,
            false => records.without_personal(),
        }
    }

    fn uses_personal(&self) -> bool {
        self.agents.state().access.uses_personal(&self.app)
    }

    /// What the person has open, when the app may know it.
    async fn open(&self) -> OpenFor {
        let open = self.agents.state().open.clone();
        let Some(now) = &open else {
            return OpenFor::default();
        };
        // Whatever is not among the workspaces that it is told of is kept back, also when these cannot be read.
        let known = self.records(&self.app).list_workspaces().await;
        let is_known = known.is_ok_and(|all| all.iter().any(|one| one.id == now.workspace_id));
        OpenFor {
            open: open.filter(|_| is_known),
            is_kept_back: !is_known,
        }
    }

    fn with_session(&self, caller: &Caller, change: impl FnOnce(&mut Session)) {
        let mut state = self.agents.state();
        if let Some(session) = (state.sessions.iter_mut()).find(|one| one.agent.id == caller.id) {
            change(session);
        }
    }

    async fn wait_until_allowed(&self) -> Result<(), Refusal> {
        let mut version = self.agents.0.version.subscribe();
        // The person allows an app and not a call, so the question stays also when this call is over.
        let decided = version.wait_for(|_| self.is_allowed().is_some());
        match timeout(self.patience, decided).await {
            Err(_) => Err(Refusal::new(
                "The person has not said yet whether you may use Strander. Tell them that a window in Strander asks for it, and try again once they answered.",
            )),
            Ok(_) if self.is_allowed() == Some(true) => Ok(()),
            Ok(_) => Err(Refusal::new(
                "The person did not allow you to use Strander. Go on without it, and do not ask again.",
            )),
        }
    }

    /// What the person says about the app, whom this asks when they said nothing yet.
    fn is_allowed(&self) -> Option<bool> {
        let mut state = self.agents.state();
        if state.access.has(&self.app) {
            return Some(true);
        }
        if state.refused.contains(&self.id) {
            return Some(false);
        }
        if !state.waiting.iter().any(|(waits, _)| *waits == self.id) {
            state.waiting.push((self.id, self.app.clone()));
            drop(state);
            // Not in here: whoever waits for a new version calls this while it reads the version.
            let agents = self.agents.clone();
            task::spawn(async move { agents.changed() });
        }
        None
    }

    async fn report(&self, caller: &Caller, says: ReportStatus) -> Result<String, Refusal> {
        let summary = actions::text("summary", Some(&says.summary))?;
        let about = match &says.about {
            Some(about) => {
                let OpenFor { open, .. } = self.open().await;
                Some(actions::find_place(&self.records(&caller.app), open.as_ref(), about).await?)
            }
            None => None,
        };
        let is_finished = says.status == GivenStatus::Finished;
        self.with_session(caller, |session| {
            session.report(is_finished, summary, about)
        });
        self.agents.changed();
        Ok(json!({ "shown": true }).to_string())
    }

    async fn ask(&self, caller: &Caller, asks: AskPerson) -> Result<String, Refusal> {
        let question = actions::text("question", Some(&asks.question))?;
        if question.as_str().is_empty() {
            return Err(Refusal::new("`question` is empty."));
        }
        let choices = asks.choices.unwrap_or_default();
        if choices.len() > MOST_CHOICES {
            return Err(Refusal(format!("Give at most {MOST_CHOICES} choices.")));
        }
        let choices = choices
            .iter()
            .map(|choice| actions::line("choices", choice));
        let choices = choices.collect::<Result<_, _>>()?;
        let mut id = None;
        self.with_session(caller, |session| id = Some(session.ask(question, choices)));
        self.agents.changed();
        match id {
            Some(id) => self.wait_for_answer(caller, id).await,
            None => Err(Refusal::new("Strander ended the connection.")),
        }
    }

    async fn wait_for_answer(&self, caller: &Caller, id: Id) -> Result<String, Refusal> {
        /// Takes the question back when the app stops to wait, and not when it only waited for as long as it can.
        struct Waiting<'a>(&'a Connection, &'a Caller, Option<Id>);
        impl Drop for Waiting<'_> {
            fn drop(&mut self) {
                if let Some(id) = self.2 {
                    self.0.with_session(self.1, |session| session.withdraw(id));
                    self.0.agents.changed();
                }
            }
        }

        let state = || {
            let state = self.agents.state();
            let session = state.sessions.iter().find(|one| one.agent.id == caller.id);
            session.map_or(AnswerState::Gone, |session| session.answer_to(id))
        };
        let mut version = self.agents.0.version.subscribe();
        let mut waiting = Waiting(self, caller, Some(id));
        let answered = version.wait_for(|_| state() != AnswerState::Open);
        let is_late = timeout(self.patience, answered).await.is_err();
        waiting.2 = None;
        drop(waiting);
        match state() {
            AnswerState::Answered(answer) => Ok(json!({ "answer": answer }).to_string()),
            AnswerState::Open if is_late => Ok(json!({
                "question": id,
                "answer": null,
                "note": "The person has not answered yet, and still sees the question. Call wait_for_answer with this question.",
            })
            .to_string()),
            _ => Err(Refusal::new("The question is not open any more. Ask it again if you still need the answer.")),
        }
    }
}

impl Drop for Connection {
    fn drop(&mut self) {
        let mut state = self.agents.state();
        state
            .waiting
            .retain(|(connection, _)| *connection != self.id);
        state.refused.retain(|connection| *connection != self.id);
        state.claims.end_all_of(self.id);
        // Who finished stays in sight, for the person who was away.
        state.sessions.retain_mut(|session| {
            if session.connection != self.id {
                return true;
            }
            session.agent.is_here = false;
            session.is_shown && session.agent.status == AgentStatus::Finished
        });
        let gone = state
            .sessions
            .iter()
            .filter(|session| !session.agent.is_here)
            .count();
        let mut over = gone.saturating_sub(MOST_FINISHED);
        state.sessions.retain(|session| {
            let is_over = !session.agent.is_here && over > 0;
            over -= usize::from(is_over);
            !is_over
        });
        drop(state);
        self.agents.changed();
    }
}
