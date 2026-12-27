//! The apps on this Mac in which the person can go on with a file of a codebase. The page is told of them by their names, asks
//! for one by its identifier, and never names a program or a path.
//!
//! Offered are the apps that open plain text, whatever the file is. An app that opens a script or a page by running it is there
//! for that kind alone, so it is not among them. Terminals and browsers are left out by themselves too, because some of them say
//! that they open any text.

#[cfg(target_os = "macos")]
mod installed;

use std::ffi::OsString;
use std::io;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Arc;

use serde::Serialize;
use tauri::async_runtime::spawn_blocking;
use ts_rs::TS;

/// Those that are told of the line with `--line`. All are IDEs of JetBrains.
const TAKE_LINE: [&str; 13] = [
    "com.jetbrains.intellij",
    "com.jetbrains.intellij.ce",
    "com.google.android.studio",
    "com.jetbrains.CLion",
    "com.jetbrains.goland",
    "com.jetbrains.PhpStorm",
    "com.jetbrains.pycharm",
    "com.jetbrains.pycharm.ce",
    "com.jetbrains.rider",
    "com.jetbrains.rubymine",
    "com.jetbrains.rustrover",
    "com.jetbrains.WebStorm",
    "com.jetbrains.datagrip",
];
/// Those that are told of it with `--goto`: Visual Studio Code and what is made of it.
const TAKE_GOTO: [&str; 5] = [
    "com.microsoft.VSCode",
    "com.microsoft.VSCodeInsiders",
    "com.vscodium",
    "com.todesktop.230313mzl4w4u92",
    "com.exafunction.windsurf",
];
/// Those that can run what they are given.
const RUN: [&str; 14] = [
    "com.apple.terminal",
    "com.googlecode.iterm2",
    "com.mitchellh.ghostty",
    "dev.warp.warp-stable",
    "net.kovidgoyal.kitty",
    "com.github.wez.wezterm",
    "org.alacritty",
    "io.alacritty",
    "co.zeit.hyper",
    "org.tabby",
    "org.python.pythonlauncher",
    "com.apple.automator",
    "com.apple.scripteditor2",
    "com.apple.installer",
];

/// An app that the person can choose.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct InstalledApp {
    /// Its identifier, such as `com.apple.TextEdit`.
    pub id: String,
    pub name: String,
}

type List = dyn Fn() -> Vec<InstalledApp> + Send + Sync;
type Open = dyn Fn(&str, &Path, u32) -> io::Result<bool> + Send + Sync;

/// The apps, or whatever stands for them in a test.
pub struct Apps {
    list: Arc<List>,
    open: Arc<Open>,
}

impl Apps {
    /// Finds the apps with `list`, and opens a file at a line with `open`, which says whether the app took it.
    pub fn new(
        list: impl Fn() -> Vec<InstalledApp> + Send + Sync + 'static,
        open: impl Fn(&str, &Path, u32) -> io::Result<bool> + Send + Sync + 'static,
    ) -> Self {
        Self {
            list: Arc::new(list),
            open: Arc::new(open),
        }
    }

    /// The ones that are installed on this Mac.
    pub fn of_system() -> Self {
        // What another app would do is nothing that the tests of the built app see.
        if cfg!(feature = "e2e") {
            let editor = InstalledApp {
                id: "com.example.editor".to_owned(),
                name: "Example Editor".to_owned(),
            };
            return Self::new(
                move || vec![editor.clone()],
                |_, file, _| Ok(file.is_file()),
            );
        }
        Self::new(installed, open)
    }

    /// The apps that can be chosen, by their names.
    ///
    /// # Errors
    ///
    /// Fails when the system cannot be asked.
    pub async fn list(&self) -> io::Result<Vec<InstalledApp>> {
        let list = Arc::clone(&self.list);
        let found = spawn_blocking(move || list()).await;
        Ok(offered(found.map_err(io::Error::other)?))
    }

    /// Opens a file in the app with the identifier `id`, at a line, from 1, where that app can. Says whether it is one of
    /// [`Apps::list`] and took the file.
    ///
    /// # Errors
    ///
    /// Fails when the system cannot be asked.
    pub async fn open(&self, id: &str, file: PathBuf, line: u32) -> io::Result<bool> {
        let Some(app) = (self.list().await?.into_iter()).find(|app| app.id == id) else {
            return Ok(false);
        };
        let open = Arc::clone(&self.open);
        spawn_blocking(move || open(&app.id, &file, line))
            .await
            .map_err(io::Error::other)?
    }
}

/// Each app once and by its name, without those that could run a file.
fn offered(mut apps: Vec<InstalledApp>) -> Vec<InstalledApp> {
    apps.retain(|app| !RUN.contains(&app.id.to_lowercase().as_str()));
    apps.sort_by_cached_key(|app| (app.name.to_lowercase(), app.id.clone()));
    // Two versions of one app have one identifier.
    let mut known = Vec::new();
    apps.retain(|app| {
        let is_new = !known.contains(&app.id);
        known.push(app.id.clone());
        is_new
    });
    apps
}

#[cfg(target_os = "macos")]
fn installed() -> Vec<InstalledApp> {
    installed::apps(TAKE_LINE.iter().chain(&TAKE_GOTO))
}

/// Strander is made for the Mac first, and asks no other system yet.
#[cfg(not(target_os = "macos"))]
fn installed() -> Vec<InstalledApp> {
    Vec::new()
}

/// What `open` of the system is asked with. An app that takes a line gets it as its own command does: with `-n` the app is told
/// of the file also when it runs already, and hands it to the window that is there.
fn arguments(id: &str, file: &Path, line: u32) -> Vec<OsString> {
    let text = |words: &[&str]| words.iter().map(Into::into).collect::<Vec<OsString>>();
    let mut place = file.as_os_str().to_owned();
    if TAKE_LINE.contains(&id) {
        let mut all = text(&["-n", "-b", id, "--args", "--line", &line.to_string()]);
        all.push(place);
        return all;
    }
    // A colon in the name would be taken for the one before the line.
    if TAKE_GOTO.contains(&id) && !file.to_string_lossy().contains(':') {
        let mut all = text(&["-n", "-b", id, "--args", "--goto"]);
        place.push(format!(":{line}"));
        all.push(place);
        return all;
    }
    let mut all = text(&["-b", id]);
    all.push(place);
    all
}

/// The one place that hands a file of a codebase to another app. The path starts at the root, so it is never taken for an
/// option, and no shell reads it.
fn open(id: &str, file: &Path, line: u32) -> io::Result<bool> {
    let status = Command::new("/usr/bin/open")
        .args(arguments(id, file, line))
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()?;
    Ok(status.success())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn app(id: &str, name: &str) -> InstalledApp {
        InstalledApp {
            id: id.to_owned(),
            name: name.to_owned(),
        }
    }

    #[test]
    fn should_name_the_line_the_way_that_each_app_takes_it() {
        let file = Path::new("/Users/someone/my code/--line; rm.rs");
        let path = file.to_str().unwrap();

        assert_eq!(
            arguments("com.jetbrains.intellij", file, 12),
            [
                "-n",
                "-b",
                "com.jetbrains.intellij",
                "--args",
                "--line",
                "12",
                path
            ]
        );
        assert_eq!(
            arguments("com.microsoft.VSCode", file, 12),
            [
                "-n",
                "-b",
                "com.microsoft.VSCode",
                "--args",
                "--goto",
                &format!("{path}:12")
            ]
        );
        assert_eq!(
            arguments("com.apple.TextEdit", file, 12),
            ["-b", "com.apple.TextEdit", path]
        );
        let odd = Path::new("/code/a:1.rs");
        assert_eq!(
            arguments("com.microsoft.VSCode", odd, 12),
            ["-b", "com.microsoft.VSCode", "/code/a:1.rs"]
        );
    }

    #[test]
    fn should_offer_each_app_once_by_name_and_none_that_runs_a_file() {
        let found = vec![
            app("dev.zed.Zed", "Zed"),
            app("com.apple.Terminal", "Terminal"),
            app("com.googlecode.iterm2", "iTerm"),
            app("com.jetbrains.intellij", "IntelliJ IDEA"),
            app("com.jetbrains.intellij", "IntelliJ IDEA 2"),
            app("com.apple.TextEdit", "TextEdit"),
        ];

        let names: Vec<_> = offered(found).into_iter().map(|app| app.name).collect();

        assert_eq!(names, ["IntelliJ IDEA", "TextEdit", "Zed"]);
    }
}
