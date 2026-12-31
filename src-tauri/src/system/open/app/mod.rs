//! The apps on this Mac in which the person can go on with a file. The page is told of them by their names, asks for one by its
//! identifier, and never names a program or a path.
//!
//! For a file of a codebase these are the apps that open plain text, whatever the file is. An app that opens a script or a page
//! by running it is there for that kind alone, so it is not among them. For a file of a linked folder, such as a PDF, these are
//! the apps of its kind, but only the ones for text when it is of a kind that runs. Terminals, browsers and whatever else can
//! run what it gets are left out by themselves too.

#[cfg(target_os = "macos")]
mod installed;

use std::ffi::OsString;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use serde::Serialize;
use tauri::async_runtime::spawn_blocking;
use ts_rs::TS;

use super::hand_over;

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
const RUN: [&str; 23] = [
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
    "com.apple.javalauncher",
    "com.apple.diskimagemounter",
    "com.apple.shortcuts",
    "com.apple.systempreferences",
    "com.apple.finder",
    "com.codeweavers.crossover",
    "com.parallels.desktop.console",
    "com.vmware.fusion",
    "org.virtualbox.app.virtualbox",
];
/// The endings of files that run, or that change this Mac, once their own app opens them.
const RUNNABLE: &[&str] = &[
    "action",
    "app",
    "appimage",
    "applescript",
    "bash",
    "bat",
    "class",
    "cmd",
    "command",
    "csh",
    "dmg",
    "exe",
    "exp",
    "fish",
    "inetloc",
    "iso",
    "jar",
    "jnlp",
    "ksh",
    "lua",
    "mobileconfig",
    "mpkg",
    "msi",
    "php",
    "pkg",
    "pl",
    "prefpane",
    "ps1",
    "py",
    "pyc",
    "pyw",
    "rb",
    "run",
    "saver",
    "scpt",
    "scptd",
    "sh",
    "shortcut",
    "sparseimage",
    "tcl",
    "tcsh",
    "terminal",
    "tk",
    "tool",
    "vbs",
    "webloc",
    "workflow",
    "xip",
    "zsh",
];

/// An app that the person can choose.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct InstalledApp {
    /// Its identifier, such as `com.apple.TextEdit`.
    pub id: String,
    pub name: String,
}

/// The apps in which one file can be opened.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct AppsOfFile {
    /// The one that the Finder opens it in, when it is among them.
    pub own: Option<InstalledApp>,
    /// All of them, by their names.
    pub all: Vec<InstalledApp>,
}

type List = dyn Fn() -> Vec<InstalledApp> + Send + Sync;
type OfFile = dyn Fn(&Path) -> AppsOfFile + Send + Sync;
type Open = dyn Fn(&str, &Path, Option<u32>) -> io::Result<bool> + Send + Sync;

/// The apps, or whatever stands for them in a test.
pub struct Apps {
    list: Arc<List>,
    of_file: Arc<OfFile>,
    open: Arc<Open>,
}

impl Apps {
    /// Finds the apps for text with `list` and those for the kind of a file with `of_file`, and opens a file, at a line if any, with
    /// `open`, which says whether the app took it.
    pub fn new(
        list: impl Fn() -> Vec<InstalledApp> + Send + Sync + 'static,
        of_file: impl Fn(&Path) -> AppsOfFile + Send + Sync + 'static,
        open: impl Fn(&str, &Path, Option<u32>) -> io::Result<bool> + Send + Sync + 'static,
    ) -> Self {
        Self {
            list: Arc::new(list),
            of_file: Arc::new(of_file),
            open: Arc::new(open),
        }
    }

    /// The ones that are installed on this Mac.
    pub fn of_system() -> Self {
        Self::new(installed, installed_for, |id, file, line| {
            hand_over(arguments(id, file, line))
        })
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

    /// The apps for a file, whatever its kind is.
    ///
    /// # Errors
    ///
    /// Fails when the system cannot be asked.
    pub async fn of_file(&self, file: PathBuf) -> io::Result<AppsOfFile> {
        let place = file.clone();
        let runs = spawn_blocking(move || is_runnable(&place)).await;
        if runs.map_err(io::Error::other)? {
            return Ok(AppsOfFile {
                own: None,
                all: self.list().await?,
            });
        }
        let of_file = Arc::clone(&self.of_file);
        let found = spawn_blocking(move || of_file(&file)).await;
        let AppsOfFile { own, mut all } = found.map_err(io::Error::other)?;
        all.extend(own.clone());
        let all = offered(all);
        Ok(AppsOfFile {
            own: own.filter(|own| all.iter().any(|app| app.id == own.id)),
            all,
        })
    }

    /// Opens a file in the app with the identifier `id`. Says whether it is one of [`Apps::of_file`] and took the file.
    ///
    /// # Errors
    ///
    /// Fails when the system cannot be asked.
    pub async fn open_file(&self, id: &str, file: PathBuf) -> io::Result<bool> {
        let offered = self.of_file(file.clone()).await?.all;
        self.hand_to(id, offered, file, None).await
    }

    /// Opens a file in the app with the identifier `id`, at a line, from 1, where that app can. Says whether it is one of
    /// [`Apps::list`] and took the file.
    ///
    /// # Errors
    ///
    /// Fails when the system cannot be asked.
    pub async fn open(&self, id: &str, file: PathBuf, line: u32) -> io::Result<bool> {
        let offered = self.list().await?;
        self.hand_to(id, offered, file, Some(line)).await
    }

    async fn hand_to(
        &self,
        id: &str,
        offered: Vec<InstalledApp>,
        file: PathBuf,
        line: Option<u32>,
    ) -> io::Result<bool> {
        let Some(app) = offered.into_iter().find(|app| app.id == id) else {
            return Ok(false);
        };
        let open = Arc::clone(&self.open);
        spawn_blocking(move || open(&app.id, &file, line))
            .await
            .map_err(io::Error::other)?
    }
}

/// Whether a file is of a kind that runs once it is opened. Without an ending it is a program when it may be run. With one the
/// ending says it, because on a disk of another system every file may be run.
fn is_runnable(file: &Path) -> bool {
    match file.extension() {
        Some(ending) => {
            let ending = ending.to_ascii_lowercase();
            RUNNABLE.iter().any(|one| ending == *one) || runs_by_kind(file)
        }
        None => may_be_run(file),
    }
}

#[cfg(unix)]
fn may_be_run(file: &Path) -> bool {
    use std::os::unix::fs::PermissionsExt;
    // One that cannot be looked at is taken for a program.
    file.metadata()
        .map_or(true, |about| about.permissions().mode() & 0o111 != 0)
}

#[cfg(not(unix))]
fn may_be_run(_: &Path) -> bool {
    true
}

#[cfg(target_os = "macos")]
fn runs_by_kind(file: &Path) -> bool {
    installed::runs(file)
}

#[cfg(not(target_os = "macos"))]
fn runs_by_kind(_: &Path) -> bool {
    false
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

#[cfg(target_os = "macos")]
fn installed_for(file: &Path) -> AppsOfFile {
    installed::apps_for(file)
}

#[cfg(not(target_os = "macos"))]
fn installed_for(_: &Path) -> AppsOfFile {
    AppsOfFile::default()
}

/// What the program of the system is asked with. An app that takes a line gets it as its own command does: with `-n` the app is told
/// of the file also when it runs already, and hands it to the window that is there.
fn arguments(id: &str, file: &Path, line: Option<u32>) -> Vec<OsString> {
    let text = |words: &[&str]| words.iter().map(Into::into).collect::<Vec<OsString>>();
    let mut place = file.as_os_str().to_owned();
    let Some(line) = line else {
        let mut all = text(&["-b", id]);
        all.push(place);
        return all;
    };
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
            arguments("com.jetbrains.intellij", file, Some(12)),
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
            arguments("com.microsoft.VSCode", file, Some(12)),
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
            arguments("com.apple.TextEdit", file, Some(12)),
            ["-b", "com.apple.TextEdit", path]
        );
        assert_eq!(
            arguments("com.jetbrains.intellij", file, None),
            ["-b", "com.jetbrains.intellij", path]
        );
        let odd = Path::new("/code/a:1.rs");
        assert_eq!(
            arguments("com.microsoft.VSCode", odd, Some(12)),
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

    #[tokio::test]
    async fn should_offer_the_apps_of_a_kind_and_none_that_runs_it() {
        let opened = |_: &str, _: &Path, _| Ok(true);
        let text = || vec![app("com.apple.TextEdit", "TextEdit")];
        let of_kind = |file: &Path| AppsOfFile {
            own: Some(match file.extension().unwrap().to_str() {
                Some("pdf") => app("com.apple.Preview", "Preview"),
                _ => app("com.apple.JavaLauncher", "Java"),
            }),
            all: vec![app("com.adobe.Reader", "Reader")],
        };
        let apps = Apps::new(text, of_kind, opened);
        let of = async |file: &str| {
            let AppsOfFile { own, all } = apps.of_file(file.into()).await.unwrap();
            let all: Vec<_> = all.into_iter().map(|app| app.name).collect();
            (own.map(|own| own.name), all.join(", "))
        };

        assert_eq!(
            of("/a/Plan.pdf").await,
            (Some("Preview".into()), "Preview, Reader".into())
        );
        assert_eq!(of("/a/a.odd").await, (None, "Reader".into()));
        for runs in ["/a/install.PKG", "/a/run.command", "/a/tool.jar", "/bin/sh"] {
            assert_eq!(of(runs).await, (None, "TextEdit".into()), "{runs}");
        }

        let open = async |id, file: &str| apps.open_file(id, file.into()).await.unwrap();
        assert!(open("com.apple.Preview", "/a/Plan.pdf").await);
        assert!(!open("com.apple.TextEdit", "/a/Plan.pdf").await);
        assert!(!open("com.adobe.Reader", "/a/tool.jar").await);
    }
}
