//! The notifications of the system: a reminder that is due, and an AI app that waits for the person while they are in another app.
//!
//! The core of Strander looks for both and not a page, so each comes once however many windows there are, and also when the last
//! one is closed. `strander_core::notices` says which reminders are due. The system is asked whether Strander may notify only once
//! there is something to be notified of.

#[cfg(target_os = "macos")]
mod mac;

use std::collections::BTreeSet;
use std::future::Future;
use std::path::Path;
use std::pin::Pin;
use std::sync::{Arc, Mutex, PoisonError};
use std::time::Duration;

use serde::Serialize;
use strander_agents::{AgentStatus, Agents, AgentsState};
use strander_core::local::LocalError;
use strander_core::notices::{self, Look, NoticeChoices, Notices};
use strander_core::records::{RecordError, Records, Reminder};
use strander_core::values::Id;
use tauri::{AppHandle, Manager, Runtime, UserAttentionType};
use time::OffsetDateTime;
use tokio::sync::Notify;
use tokio::time::{sleep, timeout};
use ts_rs::TS;

use crate::window;
use crate::windows::{Shown, Windows};

/// How long the reminders are not looked at. The Mac can have slept meanwhile, which no timer counts.
const LONGEST_REST: Duration = Duration::from_secs(30);
/// What comes at once from the apps is looked at once.
const PAUSE: Duration = Duration::from_millis(200);
/// How long "In 1 hour" puts a reminder off.
const HOUR: Duration = Duration::from_secs(3600);
/// How many reminders one notification names.
const NAMED: usize = 4;

/// The ids of the notifications. One that has the id of another takes its place.
const REMINDER: &str = "reminder:";
const REMINDERS: &str = "reminders";
const AGENT: &str = "agent:";
const APPS: &str = "apps";

/// The buttons of the notification of one reminder.
const DONE: &str = "done";
const LATER: &str = "later";

/// Whether the system lets Strander notify.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum NotificationStanding {
    /// This system or this build has no notifications.
    Unavailable,
    /// The person was not asked yet.
    Undecided,
    Allowed,
    Refused,
}

/// What the person wants to be notified of on this Mac, and whether they can be.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct NotificationsState {
    pub choices: NoticeChoices,
    pub standing: NotificationStanding,
}

/// One notification, as the system is given it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Notification {
    pub id: String,
    pub title: String,
    pub body: String,
    /// Whether it has the buttons of a reminder.
    pub has_buttons: bool,
}

type Answered = Pin<Box<dyn Future<Output = NotificationStanding> + Send>>;

/// What draws the notifications.
pub trait Center: Send + Sync {
    fn standing(&self) -> Answered;
    /// Asks the person, and waits for what they say.
    fn ask(&self) -> Answered;
    fn show(&self, notification: Notification);
    /// Takes notifications back that say nothing any more.
    fn withdraw(&self, ids: Vec<String>);
}

/// Everywhere that nothing can be drawn.
struct Nowhere;

impl Center for Nowhere {
    fn standing(&self) -> Answered {
        Box::pin(async { NotificationStanding::Unavailable })
    }

    fn ask(&self) -> Answered {
        self.standing()
    }

    fn show(&self, _: Notification) {}

    fn withdraw(&self, _: Vec<String>) {}
}

/// Keeps them in place of drawing them, for the tests.
#[derive(Clone)]
pub struct Drawn {
    standing: Arc<Mutex<NotificationStanding>>,
    shown: Arc<Mutex<Vec<Notification>>>,
    /// Where they are written too, when another program looks at them.
    file: Option<&'static str>,
}

impl Drawn {
    /// Of a system that says yes when it is asked.
    pub fn new(standing: NotificationStanding) -> Self {
        Self {
            standing: Arc::new(Mutex::new(standing)),
            shown: Arc::default(),
            file: None,
        }
    }

    /// The ones that are in sight.
    pub fn shown(&self) -> Vec<Notification> {
        let shown = self.shown.lock();
        shown.unwrap_or_else(PoisonError::into_inner).clone()
    }

    fn change(&self, change: impl FnOnce(&mut Vec<Notification>)) {
        let mut shown = self.shown.lock().unwrap_or_else(PoisonError::into_inner);
        change(&mut shown);
        if let Some(file) = self.file {
            let written = serde_json::to_vec(&*shown).map(|json| std::fs::write(file, json));
            if !matches!(written, Ok(Ok(()))) {
                log::error!("The notifications could not be written down");
            }
        }
    }
}

impl Center for Drawn {
    fn standing(&self) -> Answered {
        let standing = *self.standing.lock().unwrap_or_else(PoisonError::into_inner);
        Box::pin(async move { standing })
    }

    fn ask(&self) -> Answered {
        let mut standing = self.standing.lock().unwrap_or_else(PoisonError::into_inner);
        if *standing == NotificationStanding::Undecided {
            *standing = NotificationStanding::Allowed;
        }
        drop(standing);
        self.standing()
    }

    fn show(&self, notification: Notification) {
        self.change(|shown| {
            shown.retain(|other| other.id != notification.id);
            shown.push(notification);
        });
    }

    fn withdraw(&self, ids: Vec<String>) {
        self.change(|shown| shown.retain(|other| !ids.contains(&other.id)));
    }
}

/// The notifications of the app.
pub struct Notifications {
    notices: Arc<Notices>,
    center: Box<dyn Center>,
    /// Told when a reminder was changed, so that nobody waits for the next look.
    changed: Notify,
}

impl Notifications {
    /// The choices that are kept in `folder`, and what draws the notifications.
    pub fn new(folder: &Path, center: impl Center + 'static) -> Self {
        Self {
            notices: Arc::new(Notices::kept_in(folder)),
            center: Box::new(center),
            changed: Notify::new(),
        }
    }

    /// The ones of the system. A press on one comes back to `app`.
    pub(crate) fn of_system<R: Runtime>(folder: &Path, app: &AppHandle<R>) -> Self {
        // The tests of the built app read there what would have been drawn.
        if cfg!(feature = "e2e") {
            let drawn = Drawn {
                file: Some("/tmp/strander-e2e-notifications.json"),
                ..Drawn::new(NotificationStanding::Undecided)
            };
            return Self::new(folder, drawn);
        }
        #[cfg(target_os = "macos")]
        if let Some(center) = mac::Mac::new(app) {
            return Self::new(folder, center);
        }
        let _ = app;
        Self::new(folder, Nowhere)
    }

    pub(crate) async fn state(&self) -> NotificationsState {
        NotificationsState {
            choices: self.notices.choices(),
            standing: self.center.standing().await,
        }
    }

    /// Takes what the person wants to be notified of.
    pub(crate) async fn choose(&self, choices: NoticeChoices) -> Result<(), LocalError> {
        let notices = Arc::clone(&self.notices);
        blocking(move || notices.choose(choices)).await?
    }

    /// Has the reminders looked at now.
    pub(crate) fn look_again(&self) {
        self.changed.notify_one();
    }
}

async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> T + Send + 'static,
) -> Result<T, LocalError> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|error| LocalError::Io(std::io::Error::other(error)))
}

/// Follows the reminders and the apps for as long as Strander runs.
pub fn start<R: Runtime>(app: &AppHandle<R>) {
    tauri::async_runtime::spawn(follow_reminders(app.clone()));
    tauri::async_runtime::spawn(follow_agents(app.clone()));
}

/// Asks the person whether Strander may notify them, if nobody did yet and they want to be. It is called when there is something to be
/// notified of, and it does not wait for the answer.
pub(crate) fn ask_when_new<R: Runtime>(
    app: &AppHandle<R>,
    wants: impl FnOnce(NoticeChoices) -> bool,
) {
    if wants(app.state::<Notifications>().notices.choices()) {
        let app = app.clone();
        tauri::async_runtime::spawn(async move { allowed(&app).await });
    }
}

/// Whether Strander may notify, which the person is asked the first time.
async fn allowed<R: Runtime>(app: &AppHandle<R>) -> bool {
    let notifications = app.state::<Notifications>();
    let standing = match notifications.center.standing().await {
        NotificationStanding::Undecided => {
            let standing = notifications.center.ask().await;
            // Every page says whether it works.
            app.state::<Windows>().changed("");
            standing
        }
        known => known,
    };
    standing == NotificationStanding::Allowed
}

fn show<R: Runtime>(app: &AppHandle<R>, notification: Notification) {
    let app = app.clone();
    // The person can take their time to answer, and what is due next does not wait for that.
    tauri::async_runtime::spawn(async move {
        if allowed(&app).await {
            app.state::<Notifications>().center.show(notification);
        }
    });
}

/// Personal, and every reminder.
async fn reminders(records: &Records) -> Result<Option<(Id, Vec<Reminder>)>, RecordError> {
    let workspaces = records.list_workspaces().await?;
    let Some(personal) = workspaces.iter().find(|one| one.is_personal) else {
        return Ok(None);
    };
    let reminders = records.list_reminders(personal.id).await?;
    Ok(Some((personal.id, reminders)))
}

async fn follow_reminders<R: Runtime>(app: AppHandle<R>) {
    let notifications = app.state::<Notifications>();
    let mut is_failing = false;
    loop {
        let rest = match look(&app, OffsetDateTime::now_utc()).await {
            Ok(next) => {
                is_failing = false;
                next.map_or(LONGEST_REST, |next| next.min(LONGEST_REST))
            }
            Err(error) => {
                // Once, and not at every look.
                if !std::mem::replace(&mut is_failing, true) {
                    log::error!("The reminders could not be looked at: {error}");
                }
                LONGEST_REST
            }
        };
        // Either way it is time to look.
        let _ = timeout(rest, notifications.changed.notified()).await;
    }
}

/// Shows what is due, and says how long it is until something is.
async fn look<R: Runtime>(
    app: &AppHandle<R>,
    now: OffsetDateTime,
) -> Result<Option<Duration>, LookError> {
    let records = app.state::<Records>().inner().clone();
    let all = reminders(&records)
        .await?
        .map_or(Vec::new(), |(_, all)| all);
    let notifications = app.state::<Notifications>();
    let notices = Arc::clone(&notifications.notices);
    let look = blocking(move || notices.look(&all, now, notices::here));
    let Look { due, over, next } = look.await?;
    if !over.is_empty() {
        let over = over.iter().map(|id| format!("{REMINDER}{id}"));
        notifications.center.withdraw(over.collect());
    }
    if let Some(notification) = of_reminders(&due) {
        show(app, notification);
    }
    Ok(next)
}

#[derive(Debug, thiserror::Error)]
enum LookError {
    #[error(transparent)]
    Records(#[from] RecordError),
    #[error(transparent)]
    Notices(#[from] LocalError),
}

/// One for all that are due at once, so that nobody who comes back finds a pile of them.
fn of_reminders(due: &[Reminder]) -> Option<Notification> {
    let text = |reminder: &Reminder| reminder.details.text.as_str().to_owned();
    match due {
        [] => None,
        [one] => Some(Notification {
            id: format!("{REMINDER}{}", one.id),
            title: "Reminder".into(),
            body: text(one),
            has_buttons: true,
        }),
        many => {
            let mut lines: Vec<_> = many.iter().take(NAMED).map(text).collect();
            if many.len() > NAMED {
                lines.push(format!("and {} more", many.len() - NAMED));
            }
            Some(Notification {
                id: REMINDERS.into(),
                title: format!("{} reminders", many.len()),
                body: lines.join("\n"),
                has_buttons: false,
            })
        }
    }
}

async fn follow_agents<R: Runtime>(app: AppHandle<R>) {
    let agents = app.state::<Agents>();
    let notifications = app.state::<Notifications>();
    let mut version = 0;
    let mut changes = 0;
    let mut known = BTreeSet::new();
    loop {
        let state = agents.watch(version).await;
        version = state.version;
        // An app can have changed a reminder.
        if state.changes != changes {
            changes = state.changes;
            notifications.look_again();
        }
        let waiting = Waiting::all_of(&state);
        let shown = |all: &BTreeSet<Waiting>| -> BTreeSet<String> {
            all.iter().map(Waiting::notification_id).collect()
        };
        let over: Vec<_> = (shown(&known).difference(&shown(&waiting)).cloned()).collect();
        if !over.is_empty() {
            notifications.center.withdraw(over);
        }
        for new in waiting.difference(&known) {
            // Whoever is in Strander sees it there.
            if notifications.notices.choices().agents && !window::is_in_front(&app) {
                call_to_agent(&app, new.notification());
            }
        }
        known = waiting;
        sleep(PAUSE).await;
    }
}

/// Shows that an app waits, or has the icon in the Dock jump once where no notification can be shown.
fn call_to_agent<R: Runtime>(app: &AppHandle<R>, notification: Notification) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let notifications = app.state::<Notifications>();
        // The question of the system can stay unanswered for long.
        if notifications.center.standing().await != NotificationStanding::Allowed {
            let window = app.webview_windows().into_values().next();
            let asked = window.map(|window| {
                window.request_user_attention(Some(UserAttentionType::Informational))
            });
            if let Some(Err(error)) = asked {
                log::warn!("The icon in the Dock could not be made to jump: {error}");
            }
        }
        if allowed(&app).await {
            notifications.center.show(notification);
        }
    });
}

/// An app that waits for the person.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
enum Waiting {
    /// To be let into Strander.
    ForAccess { app: String },
    /// For the answer to a question.
    ForAnswer {
        agent: Id,
        question: Id,
        app: String,
    },
}

impl Waiting {
    fn all_of(state: &AgentsState) -> BTreeSet<Self> {
        let access = state.waiting.iter().map(|app| Self::ForAccess {
            app: app.name.as_str().to_owned(),
        });
        let answers = state.agents.iter().filter_map(|agent| match &agent.status {
            AgentStatus::Asking { question } => Some(Self::ForAnswer {
                agent: agent.id,
                question: question.id,
                app: agent.app.as_str().to_owned(),
            }),
            _ => None,
        });
        access.chain(answers).collect()
    }

    fn notification_id(&self) -> String {
        match self {
            Self::ForAccess { .. } => APPS.into(),
            Self::ForAnswer { agent, .. } => format!("{AGENT}{agent}"),
        }
    }

    /// It never has the words of the question, which can be about anything that the app was allowed to read.
    fn notification(&self) -> Notification {
        let (title, body) = match self {
            Self::ForAccess { app } => (
                "An AI app waits for you",
                format!("“{app}” wants to use Strander."),
            ),
            Self::ForAnswer { app, .. } => (
                "An AI app has a question",
                format!("“{app}” waits for your answer in Strander."),
            ),
        };
        Notification {
            id: self.notification_id(),
            title: title.into(),
            body,
            has_buttons: false,
        }
    }
}

/// The person pressed a notification, or one of its buttons when `button` names it. Anything else that they do with one, such as to
/// close it, is not told.
pub fn pressed<R: Runtime>(app: &AppHandle<R>, id: &str, button: Option<&str>) {
    let reminder = id.strip_prefix(REMINDER).and_then(Id::parse);
    match (reminder, button) {
        (Some(id), Some(button @ (DONE | LATER))) => {
            let (app, is_done) = (app.clone(), button == DONE);
            tauri::async_runtime::spawn(async move {
                if let Err(error) = act(&app, id, is_done).await {
                    log::error!("The button of a reminder did nothing: {error}");
                }
            });
        }
        (_, Some(_)) => {}
        (Some(id), None) => window::bring_to(app, Shown::Reminders { id: Some(id) }),
        (None, None) if id == REMINDERS => {
            window::bring_to(app, Shown::Reminders { id: None });
        }
        (None, None) => window::bring_to(app, Shown::Agents),
    }
}

/// Finishes a reminder, or puts it off for an hour from now. One that is gone by then, or done, is left alone.
async fn act<R: Runtime>(app: &AppHandle<R>, id: Id, is_done: bool) -> Result<(), RecordError> {
    let records = app.state::<Records>().inner().clone();
    let Some((personal, all)) = reminders(&records).await? else {
        return Ok(());
    };
    let found = all.into_iter().find(|one| one.id == id);
    let Some(reminder) = found.filter(|one| one.done_at.is_none()) else {
        return Ok(());
    };
    let mut details = reminder.details;
    if !is_done {
        let (day, time) = notices::later(notices::here(OffsetDateTime::now_utc()), HOUR);
        details.day = day;
        details.time = Some(time);
    }
    records
        .change_reminder(personal, id, reminder.revision, details, is_done)
        .await?;
    app.state::<Windows>().changed("");
    app.state::<Notifications>().look_again();
    Ok(())
}

#[cfg(test)]
mod tests {
    use serde_json::{from_value, json};

    use super::*;

    fn reminder(text: &str) -> Reminder {
        let now = "2027-01-11T06:00:00Z";
        from_value(json!({
            "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "revision": 1, "doneAt": null, "createdAt": now, "updatedAt": now,
            "details": {"text": text, "day": "2027-01-11", "time": null},
        }))
        .unwrap()
    }

    #[tokio::test]
    async fn should_show_a_reminder_when_it_is_due_and_take_it_back_once_it_is_done() {
        let folder = tempfile::tempdir().unwrap();
        let records = Records::new(folder.path());
        let drawn = Drawn::new(NotificationStanding::Undecided);
        let app = tauri::test::mock_builder()
            .manage(records.clone())
            .manage(Windows::default())
            .manage(Notifications::new(folder.path(), drawn.clone()))
            .build(tauri::test::mock_context(tauri::test::noop_assets()))
            .unwrap();
        let app = app.handle();
        let now = OffsetDateTime::now_utc();
        look(app, now).await.unwrap();
        let personal = records.list_workspaces().await.unwrap()[0].id;
        let (day, time) = notices::later(notices::here(now), HOUR);
        let details = from_value(json!({"text": "Call the bank", "day": day, "time": time}));
        let (id, details) = (Id::new(), details.unwrap());
        (records.create_reminder(personal, id, details).await).unwrap();

        let next = look(app, now).await.unwrap().unwrap();
        assert!(
            next >= HOUR && next < HOUR + Duration::from_secs(61),
            "{next:?}"
        );
        assert_eq!(drawn.shown(), []);
        assert_eq!(look(app, now + next).await.unwrap(), None);
        while drawn.shown().is_empty() {
            sleep(Duration::from_millis(5)).await;
        }
        assert_eq!(drawn.shown()[0].body, "Call the bank");
        assert!(drawn.shown()[0].has_buttons);

        act(app, id, true).await.unwrap();
        look(app, now + next).await.unwrap();
        assert_eq!(drawn.shown(), []);
    }

    #[test]
    fn should_say_one_reminder_with_its_buttons_and_several_in_one() {
        let all: Vec<_> = (1..=6)
            .map(|number| reminder(&format!("Call {number}")))
            .collect();
        let said = |count: usize| of_reminders(&all[..count]);

        assert_eq!(said(0), None);
        let one = said(1).unwrap();
        assert_eq!((one.body.as_str(), one.has_buttons), ("Call 1", true));
        let two = said(2).unwrap();
        assert_eq!(two.title, "2 reminders");
        assert_eq!(
            (two.body.as_str(), two.has_buttons),
            ("Call 1\nCall 2", false)
        );
        assert_eq!(
            said(6).unwrap().body,
            "Call 1\nCall 2\nCall 3\nCall 4\nand 2 more"
        );
    }
}
