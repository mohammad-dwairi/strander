//! Whether the person lets an app in.

use tokio::task;
use tokio::time::timeout;

use super::Connection;
use crate::actions::Refusal;

impl Connection {
    pub(super) async fn wait_until_allowed(&self) -> Result<(), Refusal> {
        let mut version = self.apps.versions();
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
        let mut state = self.apps.state();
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
            let apps = self.apps.clone();
            task::spawn(async move { apps.changed() });
        }
        None
    }
}
