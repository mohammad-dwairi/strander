//! The AI apps that wait for the person.

use std::collections::BTreeSet;
use std::time::Duration;

use strander_agents::{AgentStatus, Agents, AgentsState};
use strander_core::foundation::values::Id;
use tauri::{AppHandle, Manager, Runtime, UserAttentionType};
use tokio::time::sleep;

use crate::notifications::{Notification, NotificationStanding, Notifications, allowed};
use crate::window;

/// What comes at once from the apps is looked at once.
const PAUSE: Duration = Duration::from_millis(200);

/// The start of the id of a notification of an app that asks. One that has the id of another takes its place.
const AGENT: &str = "agent:";
/// The id of the one for the apps that want to use Strander.
const APPS: &str = "apps";

/// Tells of each one that begins to wait while the person is in another app.
pub(in crate::notifications) async fn follow<R: Runtime>(app: AppHandle<R>) {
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
