//! The menu bar of the Mac. It is Tauri's own, but for the keys that close the window: ⌘W closes a tab, as in IntelliJ, and the
//! page hears of it before the menu. So the menu names other keys, which always close the window.

use tauri::menu::{Menu, MenuEvent, MenuItem, MenuItemKind};
use tauri::{AppHandle, Manager, Runtime};

use crate::window::MAIN;

const CLOSE_WINDOW: &str = "close-window";
const KEYS: &str = "Shift+Cmd+W";

/// Makes it.
///
/// # Errors
///
/// Fails when the system refuses a part of the menu.
pub(crate) fn of_mac<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    let menu = Menu::default(app)?;
    for part in menu.items()? {
        let MenuItemKind::Submenu(part) = part else {
            continue;
        };
        for (at, item) in part.items()?.iter().enumerate() {
            if closes_window(item)? {
                part.remove_at(at)?;
                let own = MenuItem::with_id(app, CLOSE_WINDOW, "Close Window", true, Some(KEYS))?;
                part.insert(&own, at)?;
            }
        }
    }
    Ok(menu)
}

/// Tauri gives no kind of its items but their words, in which "&" stands before the letter of a shortcut.
fn closes_window<R: Runtime>(item: &MenuItemKind<R>) -> tauri::Result<bool> {
    let MenuItemKind::Predefined(item) = item else {
        return Ok(false);
    };
    Ok(item.text()?.replace('&', "").starts_with("Close"))
}

/// Closes the window as its own button does, when it is there to be closed.
pub(crate) fn on_event<R: Runtime>(app: &AppHandle<R>, event: &MenuEvent) {
    if event.id() != CLOSE_WINDOW {
        return;
    }
    let Some(window) = app.get_webview_window(MAIN) else {
        return;
    };
    if window.is_visible().unwrap_or(true)
        && let Err(error) = window.close()
    {
        log::error!("The window could not be closed: {error}");
    }
}
