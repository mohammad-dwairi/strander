//! The question before a quit on a Mac, when a program still runs in a terminal and would end with Strander.
//!
//! The Mac asks the app at every quit, whether it comes from ⌘Q, a menu, the Dock or the end of the person's session. The
//! dialog is the system's, because the window can be closed.

#[cfg(target_os = "macos")]
pub(crate) use macos::ask_before;

/// The most programs that are named.
const NAMED: usize = 8;

/// What the dialog says of the programs that run, or nothing when none does and nobody is to be asked. One without a name is `None`.
fn words(running: &[Option<String>]) -> Option<String> {
    let mut names: Vec<(String, usize)> = Vec::new();
    for name in running {
        let name = name
            .as_ref()
            .map_or("A program".into(), |name| format!("“{name}”"));
        match names.iter_mut().find(|(other, _)| *other == name) {
            Some((_, count)) => *count += 1,
            None => names.push((name, 1)),
        }
    }
    if let [_] = running {
        let (name, _) = names.first()?;
        return Some(format!(
            "{name} still runs in a terminal, and ends with Strander."
        ));
    }
    if running.is_empty() {
        return None;
    }
    let mut said = String::from("These still run in the terminals, and end with Strander:\n");
    for (name, count) in names.iter().take(NAMED) {
        said.push('\n');
        said.push_str(name);
        if *count > 1 {
            said.push_str(&format!(" ({count})"));
        }
    }
    if names.len() > NAMED {
        said.push_str(&format!("\nand {} more", names.len() - NAMED));
    }
    Some(said)
}

#[cfg(target_os = "macos")]
mod macos {
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::{Arc, OnceLock};

    use objc2::ffi::class_addMethod;
    use objc2::runtime::{AnyClass, AnyObject, Imp, Sel};
    use objc2::{MainThreadMarker, sel};
    use objc2_app_kit::{
        NSAlert, NSAlertFirstButtonReturn, NSAlertStyle, NSApplication,
        NSApplicationTerminateReply, NSFloatingWindowLevel,
    };
    use objc2_foundation::NSString;
    use strander_core::terminals::Terminals;
    use tauri::{AppHandle, Manager, Wry};

    use super::words;

    static APP: OnceLock<AppHandle<Wry>> = OnceLock::new();
    static IS_ASKING: AtomicBool = AtomicBool::new(false);

    type ShouldTerminate = extern "C-unwind" fn(
        &AnyObject,
        Sel,
        Option<&NSApplication>,
    ) -> NSApplicationTerminateReply;

    /// Has the Mac ask before each quit. Tauri's own delegate of the app does not answer that, so the method is added to it.
    pub(crate) fn ask_before(app: &AppHandle<Wry>) {
        let answer: ShouldTerminate = should_terminate;
        let is_added = MainThreadMarker::new().is_some_and(|main| {
            let application = NSApplication::sharedApplication(main);
            let Some(delegate) = application.delegate() else {
                return false;
            };
            let object: &AnyObject = (*delegate).as_ref();
            // SAFETY: the function has the parameters and the answer that AppKit documents for this method, which the encoding
            // says too: an unsigned number for the object, the selector and an object. The class is registered and lives on.
            let is_added = unsafe {
                class_addMethod(
                    std::ptr::from_ref::<AnyClass>(object.class()).cast_mut(),
                    sel!(applicationShouldTerminate:),
                    std::mem::transmute::<ShouldTerminate, Imp>(answer),
                    c"Q@:@".as_ptr(),
                )
            };
            // AppKit can have looked already at what the delegate answers, and looks again when it is given one.
            application.setDelegate(None);
            application.setDelegate(Some(&delegate));
            is_added.as_bool()
        });
        if !is_added || APP.set(app.clone()).is_err() {
            log::error!("Strander cannot ask before a quit");
        }
    }

    extern "C-unwind" fn should_terminate(
        _: &AnyObject,
        _: Sel,
        _: Option<&NSApplication>,
    ) -> NSApplicationTerminateReply {
        let terminals = APP.get().and_then(AppHandle::try_state::<Arc<Terminals>>);
        let running = terminals.map(|terminals| terminals.running());
        let Some(words) = running.and_then(|running| words(&running)) else {
            return NSApplicationTerminateReply::TerminateNow;
        };
        // Quit once more while the question is there, such as from the Dock.
        if IS_ASKING.swap(true, Ordering::AcqRel) {
            return NSApplicationTerminateReply::TerminateCancel;
        }
        let quits = MainThreadMarker::new().is_none_or(|main| ask(main, &words));
        IS_ASKING.store(false, Ordering::Release);
        if quits {
            NSApplicationTerminateReply::TerminateNow
        } else {
            NSApplicationTerminateReply::TerminateCancel
        }
    }

    /// Shows the question and waits for the answer. What runs goes on meanwhile.
    fn ask(main: MainThreadMarker, words: &str) -> bool {
        // The person can be in another app, and quit from the Dock.
        #[expect(deprecated, reason = "the new one is not there before macOS 14")]
        NSApplication::sharedApplication(main).activateIgnoringOtherApps(true);
        let alert = NSAlert::new(main);
        alert.setAlertStyle(NSAlertStyle::Warning);
        alert.setMessageText(&NSString::from_str("Quit Strander?"));
        alert.setInformativeText(&NSString::from_str(words));
        alert.addButtonWithTitle(&NSString::from_str("Quit"));
        // Escape presses the one with this name.
        alert.addButtonWithTitle(&NSString::from_str("Cancel"));
        // Above the windows of other apps. The Mac ignores a second quit meanwhile, so whoever does not see the question would
        // see nothing happen.
        alert.window().setLevel(NSFloatingWindowLevel);
        alert.runModal() == NSAlertFirstButtonReturn
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn said(names: &[&str]) -> Option<String> {
        let names: Vec<_> = names.iter().map(|name| Some((*name).to_owned())).collect();
        words(&names)
    }

    #[test]
    fn should_ask_nothing_when_nothing_runs() {
        assert_eq!(said(&[]), None);
    }

    #[test]
    fn should_name_what_runs() {
        assert_eq!(
            said(&["claude"]).unwrap(),
            "“claude” still runs in a terminal, and ends with Strander."
        );
        assert_eq!(
            words(&[None]).unwrap(),
            "A program still runs in a terminal, and ends with Strander."
        );
        assert_eq!(
            said(&["claude", "node", "claude"]).unwrap(),
            "These still run in the terminals, and end with Strander:\n\n“claude” (2)\n“node”"
        );
    }

    #[test]
    fn should_stay_short_when_much_runs() {
        let names: Vec<_> = (0..20).map(|number| Some(number.to_string())).collect();

        let said = words(&names).unwrap();

        assert!(said.ends_with("“7”\nand 12 more"), "{said}");
    }
}
