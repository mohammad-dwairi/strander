//! The dialog of the system to print what the window shows.

use tauri::{Runtime, WebviewWindow};

/// Opens it. What Tauri does by itself on macOS leaves no margin, so a printer would cut off the edges of the text.
///
/// # Errors
///
/// Fails when the window is gone.
#[cfg(target_os = "macos")]
pub(crate) fn print<R: Runtime>(window: &WebviewWindow<R>) -> tauri::Result<()> {
    use objc2::rc::Retained;
    use objc2_app_kit::NSPrintInfo;
    use objc2_foundation::NSCopying;
    use objc2_web_kit::WKWebView;

    /// Of each edge of the paper, in points: 18 millimeters.
    const MARGIN: f64 = 51.0;

    window.with_webview(|webview| {
        // SAFETY: Tauri gives the view of this window, which lives, and calls this on the main thread.
        let Some(view) = (unsafe { Retained::retain(webview.inner().cast::<WKWebView>()) }) else {
            return;
        };
        let Some(window) = view.window() else {
            return;
        };
        // A copy, so that the margins are those of this dialog alone.
        let paper: Retained<NSPrintInfo> = NSPrintInfo::sharedPrintInfo().copy();
        paper.setTopMargin(MARGIN);
        paper.setRightMargin(MARGIN);
        paper.setBottomMargin(MARGIN);
        paper.setLeftMargin(MARGIN);
        // SAFETY: nobody is to be told of the end, so there is neither a delegate nor a method of one.
        unsafe {
            let printing = view.printOperationWithPrintInfo(&paper);
            // The window goes on being drawn meanwhile.
            printing.setCanSpawnSeparateThread(true);
            printing.runOperationModalForWindow_delegate_didRunSelector_contextInfo(
                &window,
                None,
                None,
                std::ptr::null_mut(),
            );
        }
    })
}

/// Opens it.
///
/// # Errors
///
/// Fails when the window is gone.
#[cfg(not(target_os = "macos"))]
pub(crate) fn print<R: Runtime>(window: &WebviewWindow<R>) -> tauri::Result<()> {
    window.print()
}
