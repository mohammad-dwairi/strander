//! The look for a newer version that nobody pressed for: at the start, and once a day while Strander runs. It only tells the page what
//! there is.

use std::time::{Duration, SystemTime};

use tauri::{AppHandle, Manager, Runtime};

use super::Updates;
use super::from_github::is_in_app;

/// How long an answer is good for.
const DAY: Duration = Duration::from_secs(24 * 60 * 60);

/// How often it is seen whether the day is over. A timer stands still while the Mac sleeps, so none runs for the whole day. After a
/// look without an answer the next one is then too.
const HOUR: Duration = Duration::from_secs(60 * 60);

/// Looks for as long as Strander runs. What is no app cannot be updated, such as the one of `pnpm tauri dev`, so nobody is asked there.
pub fn start<R: Runtime>(app: &AppHandle<R>) {
    if is_in_app() {
        tauri::async_runtime::spawn(follow(app.clone()));
    }
}

async fn follow<R: Runtime>(app: AppHandle<R>) {
    let updates = app.state::<Updates>();
    let mut answered = None;
    loop {
        let now = SystemTime::now();
        // Why there is no answer is in the log. The person hears it when they ask themselves.
        if is_due(answered, now) && updates.check().await.is_ok() {
            answered = Some(now);
        }
        tokio::time::sleep(HOUR).await;
    }
}

/// Whether a day went by since the last answer. A clock that was set back does not hold up the next look.
fn is_due(answered: Option<SystemTime>, now: SystemTime) -> bool {
    answered.is_none_or(|answered| {
        now.duration_since(answered)
            .map_or(true, |since| since >= DAY)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_look_at_the_start_and_again_after_a_day() {
        let now = SystemTime::now();

        assert!(is_due(None, now));
        assert!(!is_due(Some(now - HOUR), now));
        assert!(is_due(Some(now - DAY), now));
    }

    #[test]
    fn should_look_again_when_the_clock_was_set_back() {
        let now = SystemTime::now();

        assert!(is_due(Some(now + HOUR), now));
    }
}
