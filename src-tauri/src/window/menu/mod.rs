//! The menu bar of the Mac. It is Tauri's own, but for the keys that close the window: ⌘W closes a tab, as in IntelliJ, and the
//! page hears of it before the menu. So the menu names other keys, which always close the window. The menu of the app has
//! "Check for Updates…" too, where every Mac app has it.

use tauri::menu::{Menu, MenuEvent, MenuItem, MenuItemKind};
use tauri::{AppHandle, Runtime};

use crate::window::{self, Shown};

const CLOSE_WINDOW: &str = "close-window";
const CHECK_FOR_UPDATES: &str = "check-for-updates";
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
    // The first one is the app's own, and begins with "About Strander".
    if let Some(MenuItemKind::Submenu(own)) = menu.items()?.first() {
        let check = MenuItem::with_id(
            app,
            CHECK_FOR_UPDATES,
            "Check for Updates…",
            true,
            None::<&str>,
        )?;
        own.insert(&check, 1)?;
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

/// Does what the person chose of the two that are not Tauri's own.
pub(crate) fn on_event<R: Runtime>(app: &AppHandle<R>, event: &MenuEvent) {
    if event.id() == CHECK_FOR_UPDATES {
        window::bring_to(app, Shown::Update);
    } else if event.id() == CLOSE_WINDOW {
        close_window(app);
    }
}

/// Closes the window that the person is in as its own button does, when it is there to be closed.
fn close_window<R: Runtime>(app: &AppHandle<R>) {
    let Some(window) = window::focused(app) else {
        return;
    };
    if window.is_visible().unwrap_or(true)
        && let Err(error) = window.close()
    {
        log::error!("The window could not be closed: {error}");
    }
}
