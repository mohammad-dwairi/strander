//! What it means on a Mac to close the last window: it goes out of sight, and Strander goes on. The page stays as it is, and so does
//! what runs in the terminals. A click on the icon in the Dock brings the window back, and only Quit ends the app.
//!
//! Elsewhere nothing would bring the window back, so there the app ends with it. A window that is not the last one
//! ends, see [`Windows`](crate::window::Windows).

#[cfg(target_os = "macos")]
mod macos;

use std::collections::HashMap;
use std::sync::{Mutex, PoisonError};

#[cfg(target_os = "macos")]
pub(crate) use macos::{bring_back, close, keep};

/// Whether each window is closed, and how it was before, by its label.
#[derive(Debug, Default)]
struct Closing(Mutex<HashMap<String, State>>);

#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
enum State {
    #[default]
    Open,
    /// Closed while it filled the screen, which it has to leave first: the Mac would keep an empty black screen in its place.
    LeavesFullScreen,
    Closed {
        was_full: bool,
    },
}

/// What is to be done with the window.
#[derive(Debug, PartialEq, Eq)]
enum Step {
    Nothing,
    Hide,
    LeaveFullScreen,
}

impl Closing {
    /// The person closes the window.
    fn close(&self, label: &str, is_full: bool) -> Step {
        self.change(label, |state| match state {
            // Pressed twice.
            State::LeavesFullScreen => (state, Step::Nothing),
            _ if is_full => (State::LeavesFullScreen, Step::LeaveFullScreen),
            _ => (State::Closed { was_full: false }, Step::Hide),
        })
    }

    /// The window has left full screen, because it was closed or because the person wanted it so.
    fn left_full_screen(&self, label: &str) -> Step {
        self.change(label, |state| match state {
            State::LeavesFullScreen => (State::Closed { was_full: true }, Step::Hide),
            _ => (state, Step::Nothing),
        })
    }

    /// The person wants the window back. Tells whether it filled the screen when they closed it.
    fn open(&self, label: &str) -> bool {
        self.change(label, |state| {
            let was_full = matches!(
                state,
                State::LeavesFullScreen | State::Closed { was_full: true }
            );
            (State::Open, was_full)
        })
    }

    /// Whether the person closed the window.
    fn is_closed(&self, label: &str) -> bool {
        self.change(label, |state| (state, state != State::Open))
    }

    fn change<T>(&self, label: &str, next: impl FnOnce(State) -> (State, T)) -> T {
        let mut states = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        let state = states.entry(label.to_owned()).or_default();
        let (after, answer) = next(*state);
        *state = after;
        answer
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_hide_a_window_and_bring_it_back_as_often_as_the_person_likes() {
        let closing = Closing::default();

        for _ in 0..2 {
            assert_eq!(closing.close("main", false), Step::Hide);
            assert!(closing.is_closed("main") && !closing.is_closed("window-2"));
            assert!(!closing.open("main"));
            assert!(!closing.is_closed("main"));
        }
    }

    #[test]
    fn should_leave_full_screen_before_it_hides_and_come_back_to_it() {
        let closing = Closing::default();

        assert_eq!(closing.close("main", true), Step::LeaveFullScreen);
        assert_eq!(closing.close("main", false), Step::Nothing, "pressed twice");
        assert_eq!(closing.left_full_screen("main"), Step::Hide);
        assert!(closing.open("main"));

        assert_eq!(closing.close("main", false), Step::Hide);
        assert!(!closing.open("main"), "it was not full this time");
    }

    #[test]
    fn should_stay_when_it_only_leaves_full_screen() {
        assert_eq!(Closing::default().left_full_screen("main"), Step::Nothing);
    }

    #[test]
    fn should_stay_when_it_is_wanted_back_while_it_leaves_full_screen() {
        let closing = Closing::default();
        closing.close("main", true);

        assert!(closing.open("main"));
        assert_eq!(closing.left_full_screen("main"), Step::Nothing);
    }
}
