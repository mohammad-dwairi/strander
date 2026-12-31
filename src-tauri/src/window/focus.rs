//! Finds the window that the person is in, and brings one to the front.

use strander_core::foundation::values::Id;
use tauri::{AppHandle, Manager, Runtime, WebviewWindow};

use super::open_windows::{Shown, Windows};

/// The window that the person is in, or the only one.
pub(crate) fn focused<R: Runtime>(app: &AppHandle<R>) -> Option<WebviewWindow<R>> {
    let mut windows: Vec<_> = app.webview_windows().into_values().collect();
    let at = (windows.iter())
        .position(|window| window.is_focused().unwrap_or_default())
        .or_else(|| (windows.len() == 1).then_some(0))?;
    Some(windows.swap_remove(at))
}

/// Whether the person is in one of the windows.
pub(crate) fn is_in_front<R: Runtime>(app: &AppHandle<R>) -> bool {
    (app.webview_windows().values()).any(|window| window.is_focused().unwrap_or_default())
}

/// Whether a window is in sight, and neither closed nor in the Dock.
pub(super) fn is_seen<R: Runtime>(window: &WebviewWindow<R>) -> bool {
    window.is_visible().unwrap_or_default() && !window.is_minimized().unwrap_or_default()
}

/// Brings a window to the front, also when all of them are closed or in the Dock, and has its page show something: the one that
/// the person is in, or else one that is in sight. The reminders are on Home, so a window that leads there comes first for them.
pub(crate) fn bring_to<R: Runtime>(app: &AppHandle<R>, shown: Shown) {
    #[cfg(target_os = "macos")]
    super::closing::last_window::bring_back(app);
    let windows: Vec<_> = app.webview_windows().into_values().collect();
    let home = match shown {
        Shown::Agents | Shown::Update | Shown::Terminal { .. } => None,
        Shown::Reminders { .. } | Shown::Home { .. } => best_of(app, windows_only_for(app, None)),
    };
    let Some(window) = home.or_else(|| best_of(app, windows)) else {
        return;
    };
    app.state::<Windows>().show(window.label(), shown);
    to_front(&window);
}

/// Brings the window that is for a workspace alone to the front, or one that leads to Home and has its page go there. Tells
/// whether there is one.
pub(crate) fn go_to<R: Runtime>(
    app: &AppHandle<R>,
    workspace: Option<Id>,
    item: Option<Id>,
) -> bool {
    let Some(window) = best_of(app, windows_only_for(app, workspace)) else {
        return false;
    };
    if workspace.is_none() {
        (app.state::<Windows>()).show(window.label(), Shown::Home { id: item });
    }
    to_front(&window);
    true
}

/// Brings a window to the front and has its page show one of its terminals. Tells whether the window is there.
pub(crate) fn go_to_terminal<R: Runtime>(app: &AppHandle<R>, label: &str, id: Id) -> bool {
    let Some(window) = app.get_webview_window(label) else {
        return false;
    };
    app.state::<Windows>().show(label, Shown::Terminal { id });
    to_front(&window);
    true
}

fn windows_only_for<R: Runtime>(
    app: &AppHandle<R>,
    workspace: Option<Id>,
) -> Vec<WebviewWindow<R>> {
    let labels = app.state::<Windows>().only_for(workspace);
    (labels.iter())
        .filter_map(|label| app.get_webview_window(label))
        .collect()
}

/// The one that the person is in, or else one that is in sight, or else any.
fn best_of<R: Runtime>(
    app: &AppHandle<R>,
    windows: Vec<WebviewWindow<R>>,
) -> Option<WebviewWindow<R>> {
    let in_use = focused(app);
    (windows.iter())
        .find(|window| (in_use.as_ref()).is_some_and(|used| used.label() == window.label()))
        .or_else(|| windows.iter().find(|window| is_seen(window)))
        .or_else(|| windows.first())
        .cloned()
}

fn to_front<R: Runtime>(window: &WebviewWindow<R>) {
    if let Err(error) = window.unminimize().and_then(|()| window.set_focus()) {
        log::error!("The window could not be brought to the front: {error}");
    }
}
