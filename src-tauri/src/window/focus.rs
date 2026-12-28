//! Finds the window that the person is in, and brings one to the front.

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

/// Brings a window to the front, also when all of them are closed or in the Dock, and has its page show something: the one that
/// the person is in, or else one that is in sight.
pub(crate) fn bring_to<R: Runtime>(app: &AppHandle<R>, shown: Shown) {
    #[cfg(target_os = "macos")]
    super::closing::last_window::bring_back(app);
    let is_seen = |window: &WebviewWindow<R>| {
        window.is_visible().unwrap_or_default() && !window.is_minimized().unwrap_or_default()
    };
    let windows = app.webview_windows();
    let window = focused(app)
        .or_else(|| windows.values().find(|window| is_seen(window)).cloned())
        .or_else(|| windows.into_values().next());
    let Some(window) = window else { return };
    app.state::<Windows>().show(window.label(), shown);
    if let Err(error) = window.unminimize().and_then(|()| window.set_focus()) {
        log::error!("The window could not be brought to the front: {error}");
    }
}
