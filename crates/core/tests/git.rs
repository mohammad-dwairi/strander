//! Git in a codebase, with the Git of this machine and repositories of its own.
#![cfg(unix)]

use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::Command;

use serde_json::{from_value, json};
use strander_core::code::{CodeError, LARGEST_FILE, Way};
use strander_core::git::{BranchName, ChangeKind, GitError, Message, PullKind, Repository};

/// A folder with repositories, which nothing else than a test changes.
struct Disk(tempfile::TempDir);

impl Disk {
    fn new() -> Self {
        Self(tempfile::tempdir().unwrap())
    }

    /// A repository with one commit, of the file `main.rs`.
    fn repository(&self, name: &str) -> PathBuf {
        let folder = self.empty(name);
        fs::write(folder.join("main.rs"), "fn main() {}\n").unwrap();
        git(&folder, &["add", "."]);
        git(&folder, &["commit", "-m", "First"]);
        folder
    }

    fn empty(&self, name: &str) -> PathBuf {
        let folder = self.0.path().canonicalize().unwrap().join(name);
        fs::create_dir(&folder).unwrap();
        git(&folder, &["init", "--initial-branch=main"]);
        set_up(&folder);
        folder
    }

    /// Two copies of one repository, which both follow the same remote.
    fn pair(&self) -> (PathBuf, PathBuf) {
        let first = self.repository("first");
        git(self.0.path(), &["clone", "--bare", "first", "remote.git"]);
        git(&first, &["remote", "add", "origin", "../remote.git"]);
        git(&first, &["fetch"]);
        git(&first, &["branch", "--set-upstream-to=origin/main"]);
        git(self.0.path(), &["clone", "remote.git", "second"]);
        let second = first.with_file_name("second");
        set_up(&second);
        (first, second)
    }
}

/// The settings that a test must not take from the person who runs it.
fn set_up(folder: &Path) {
    for (name, value) in [
        ("user.name", "Someone"),
        ("user.email", "someone@example.com"),
        ("commit.gpgsign", "false"),
        ("core.hooksPath", ".git/hooks"),
        ("core.autocrlf", "false"),
    ] {
        git(folder, &["config", name, value]);
    }
}

fn git(folder: &Path, args: &[&str]) -> String {
    let output = Command::new("git")
        .current_dir(folder)
        .args(args)
        .output()
        .unwrap();
    let errors = String::from_utf8_lossy(&output.stderr);
    assert!(output.status.success(), "{args:?}: {errors}");
    String::from_utf8(output.stdout).unwrap()
}

/// Puts a program in place of a hook, or anywhere else.
fn script(path: &Path, lines: &str) {
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    fs::write(path, format!("#!/bin/sh\n{lines}\n")).unwrap();
    fs::set_permissions(path, fs::Permissions::from_mode(0o755)).unwrap();
}

fn at(folder: &Path) -> Repository {
    Repository::at(folder).expect("there is one")
}

fn way(text: &str) -> Way {
    Way::parse(text).unwrap()
}

fn message(text: &str) -> Message {
    from_value(json!(text)).unwrap()
}

fn branch(text: &str) -> BranchName {
    from_value(json!(text)).unwrap()
}

async fn changes(folder: &Path) -> Vec<(String, ChangeKind)> {
    let state = at(folder).state().await.unwrap();
    let changes = state.changes.into_iter();
    changes
        .map(|change| (change.path.as_str().to_owned(), change.kind))
        .collect()
}

/// Changes a file and commits it past Strander.
fn commit_past(folder: &Path, file: &str, text: &str) {
    fs::write(folder.join(file), text).unwrap();
    git(folder, &["add", "."]);
    git(folder, &["commit", "-m", "Elsewhere"]);
}

#[tokio::test]
async fn should_be_there_only_when_git_is_right_in_the_folder() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    fs::create_dir(folder.join("src")).unwrap();

    assert!(Repository::at(&folder).is_some());
    assert!(Repository::at(&folder.join("src")).is_none());

    // One that only looks like it never leads to the one around it.
    fs::create_dir(folder.join("src/.git")).unwrap();
    let state = at(&folder.join("src")).state().await;
    assert!(matches!(state, Err(GitError::Refused(_))), "{state:?}");
}

#[tokio::test]
async fn should_tell_what_was_changed_and_give_the_text_from_before() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    fs::write(folder.join("main.rs"), "fn main() { }\n").unwrap();
    fs::create_dir(folder.join("a *")).unwrap();
    fs::write(folder.join("a */ü.rs"), "").unwrap();

    let state = at(&folder).state().await.unwrap();

    assert_eq!(state.branch.as_deref(), Some("main"));
    assert_eq!(
        state.head,
        Some(git(&folder, &["rev-parse", "HEAD"]).trim().into())
    );
    assert!(!state.is_half_done && !state.is_cut);
    assert_eq!(
        changes(&folder).await,
        [
            ("a */ü.rs".into(), ChangeKind::Untracked),
            ("main.rs".into(), ChangeKind::Modified)
        ]
    );
    let committed = async |path: &str| at(&folder).committed(&way(path)).await;
    assert_eq!(
        committed("main.rs").await,
        Ok(Some("fn main() {}\n".into()))
    );
    assert_eq!(committed("a */ü.rs").await, Ok(None));
}

#[tokio::test]
async fn should_tell_what_is_ignored_but_not_what_git_knows() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    for name in ["target/deep", "build", "src"] {
        fs::create_dir_all(folder.join(name)).unwrap();
    }
    for name in [
        "target/deep/a",
        "build/own",
        "build/kept",
        "src/a.log",
        "src/a.rs",
        "kept.log",
    ] {
        fs::write(folder.join(name), "").unwrap();
    }
    fs::write(folder.join(".gitignore"), "target/\nbuild/\n*.log\n").unwrap();
    git(&folder, &["add", "--force", "build/kept", "kept.log"]);

    let state = at(&folder).state().await.unwrap();

    let mut ignored: Vec<_> = state.ignored.iter().map(Way::as_str).collect();
    ignored.sort_unstable();
    assert_eq!(ignored, ["build/own", "src/a.log", "target"]);
    assert_eq!(state.changes.len(), 4, "{:?}", state.changes);
}

#[tokio::test]
async fn should_give_no_text_that_an_editor_would_not_show() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    let large = "x".repeat(usize::try_from(LARGEST_FILE).unwrap() + 1);
    fs::write(folder.join("large"), large).unwrap();
    fs::write(folder.join("image"), b"\0\xff").unwrap();
    fs::write(folder.join("windows"), "\u{feff}a\r\nb\r\n").unwrap();
    git(&folder, &["add", "."]);
    git(&folder, &["commit", "-m", "More"]);

    let committed = async |path: &str| at(&folder).committed(&way(path)).await;

    assert_eq!(committed("large").await, Err(CodeError::TooLarge.into()));
    assert_eq!(committed("image").await, Err(CodeError::NoText.into()));
    assert_eq!(committed("windows").await, Ok(Some("a\nb\n".into())));
}

#[tokio::test]
async fn should_commit_the_chosen_files_and_leave_the_others_as_they_are() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    fs::write(folder.join("staged.rs"), "").unwrap();
    git(&folder, &["add", "staged.rs"]);
    fs::write(folder.join("main.rs"), "fn main() { }\n").unwrap();
    fs::write(folder.join("*.rs"), "new\n").unwrap();
    fs::write(folder.join("other.rs"), "").unwrap();

    at(&folder)
        .commit(
            &message("Ask once\n\n# why"),
            &[way("main.rs"), way("*.rs")],
        )
        .await
        .unwrap();

    let last = git(&folder, &["show", "--name-status", "--format=%B"]);
    assert_eq!(last.trim(), "Ask once\n\n# why\n\n\nA\t*.rs\nM\tmain.rs");
    assert_eq!(
        changes(&folder).await,
        [
            ("other.rs".into(), ChangeKind::Untracked),
            ("staged.rs".into(), ChangeKind::Added)
        ]
    );
    let nothing = at(&folder)
        .commit(&message("Again"), &[way("main.rs")])
        .await;
    assert_eq!(nothing, Err(GitError::Nothing));
    let none = at(&folder).commit(&message("None"), &[]).await;
    assert_eq!(none, Err(GitError::Nothing));
}

#[tokio::test]
async fn should_commit_a_removed_file_and_the_first_file_of_all() {
    let disk = Disk::new();
    let folder = disk.empty("shop");
    fs::write(folder.join("main.rs"), "").unwrap();
    let commit = async || {
        at(&folder)
            .commit(&message("Change"), &[way("main.rs")])
            .await
    };

    assert_eq!(at(&folder).state().await.unwrap().head, None);
    assert_eq!(commit().await, Ok(()));
    fs::remove_file(folder.join("main.rs")).unwrap();
    assert_eq!(
        changes(&folder).await,
        [("main.rs".into(), ChangeKind::Removed)]
    );
    assert_eq!(commit().await, Ok(()));

    assert_eq!(changes(&folder).await, []);
    assert_eq!(git(&folder, &["ls-files"]), "");
}

#[tokio::test]
async fn should_roll_back_the_chosen_files_and_lose_no_other() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    let write = |name: &str, text: &str| fs::write(folder.join(name), text).unwrap();
    let read = |name: &str| fs::read_to_string(folder.join(name)).unwrap();
    fs::create_dir(folder.join("src")).unwrap();
    for name in ["gone.rs", "kept.rs", "staged.rs", "src/in.rs"] {
        write(name, "before\n");
    }
    commit_past(&folder, "forgotten.rs", "before\n");
    for name in [
        "main.rs",
        "kept.rs",
        "staged.rs",
        "src/in.rs",
        "new.rs",
        "*.rs",
    ] {
        write(name, "mine\n");
    }
    git(&folder, &["add", "staged.rs", "new.rs"]);
    git(&folder, &["rm", "--cached", "forgotten.rs"]);
    fs::remove_file(folder.join("gone.rs")).unwrap();

    let chosen = [
        "main.rs",
        "staged.rs",
        "gone.rs",
        "forgotten.rs",
        "new.rs",
        "*.rs",
        "src",
    ];
    let chosen = chosen.map(way);
    at(&folder).roll_back(&chosen).await.unwrap();

    assert_eq!(read("main.rs"), "fn main() {}\n");
    assert_eq!(read("staged.rs"), "before\n");
    assert_eq!(read("gone.rs"), "before\n");
    assert_eq!(read("new.rs"), "mine\n", "the last commit does not have it");
    assert_eq!(read("*.rs"), "mine\n", "Git never knew it");
    assert_eq!(
        changes(&folder).await,
        [
            ("*.rs".into(), ChangeKind::Untracked),
            ("kept.rs".into(), ChangeKind::Modified),
            ("new.rs".into(), ChangeKind::Untracked),
            ("src/in.rs".into(), ChangeKind::Modified)
        ]
    );
    let nothing = at(&folder).roll_back(&[way("*.rs"), way("src")]).await;
    assert_eq!(nothing, Err(GitError::Nothing));
}

#[tokio::test]
async fn should_roll_back_a_file_before_the_first_commit() {
    let disk = Disk::new();
    let folder = disk.empty("shop");
    fs::write(folder.join("main.rs"), "mine\n").unwrap();
    git(&folder, &["add", "main.rs"]);

    at(&folder).roll_back(&[way("main.rs")]).await.unwrap();

    assert_eq!(
        changes(&folder).await,
        [("main.rs".into(), ChangeKind::Untracked)]
    );
    assert!(folder.join("main.rs").is_file());
}

#[tokio::test]
async fn should_commit_nothing_when_a_hook_refuses_and_say_what_it_said() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    script(
        &folder.join(".git/hooks/pre-commit"),
        "printf '\\033[31mno tabs\\033[0m\\n' >&2; exit 1",
    );
    fs::write(folder.join("new.rs"), "\t").unwrap();
    let before = changes(&folder).await;

    let refused = at(&folder).commit(&message("Tabs"), &[way("new.rs")]).await;

    assert_eq!(refused, Err(GitError::Refused("no tabs".into())));
    assert_eq!(changes(&folder).await, before);
}

#[tokio::test]
async fn should_start_no_program_that_a_repository_names_while_it_only_reads() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    let mark = folder.with_file_name("ran");
    let program = folder.with_file_name("program");
    script(
        &program,
        &format!("echo \"$0 $*\" >> '{}'; cat", mark.display()),
    );
    let program = program.to_str().unwrap();
    fs::write(folder.join(".gitattributes"), "*.rs filter=own diff=own\n").unwrap();
    for setting in [
        "core.fsmonitor",
        "filter.own.clean",
        "filter.own.process",
        "diff.own.textconv",
        "diff.external",
        "core.pager",
        "core.sshCommand",
    ] {
        git(&folder, &["config", setting, program]);
    }
    git(&folder, &["config", "filter.own.required", "true"]);
    fs::write(folder.join("main.rs"), "fn main() { }\n").unwrap();
    script(&folder.join(".git/hooks/post-index-change"), program);

    let repository = at(&folder);
    let state = repository.state().await.unwrap();
    repository.committed(&way("main.rs")).await.unwrap();
    repository.branches().await.unwrap();

    assert_eq!(state.changes.len(), 2);
    let ran = fs::read_to_string(&mark);
    assert!(ran.is_err(), "it ran: {ran:?}");
}

#[tokio::test]
async fn should_get_nothing_from_a_remote_while_it_only_reads() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    let mark = folder.with_file_name("ran");
    let program = folder.with_file_name("program");
    script(&program, &format!("echo ran >> '{}'", mark.display()));
    let program = program.to_str().unwrap();
    for (setting, value) in [
        ("core.repositoryFormatVersion", "1"),
        ("extensions.partialClone", "origin"),
        ("remote.origin.url", "../nowhere"),
        ("remote.origin.promisor", "true"),
        ("remote.origin.uploadpack", program),
    ] {
        git(&folder, &["config", setting, value]);
    }
    let object = git(&folder, &["rev-parse", "HEAD:main.rs"]);
    let (start, rest) = object.trim().split_at(2);
    let object = folder.join(".git/objects").join(start).join(rest);
    fs::rename(object, folder.with_file_name("away")).unwrap();

    let committed = at(&folder).committed(&way("main.rs")).await;

    assert_eq!(committed, Ok(None));
    assert!(!mark.exists());
}

#[tokio::test]
async fn should_start_a_branch_and_go_to_another() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    let repository = at(&folder);

    repository.create_branch(&branch("faster")).await.unwrap();
    commit_past(&folder, "main.rs", "fn main() { fast() }\n");

    let state = repository.state().await.unwrap();
    assert_eq!(state.branch.as_deref(), Some("faster"));
    let again = repository.create_branch(&branch("main")).await;
    assert_eq!(again, Err(GitError::BranchTaken));
    let refused = repository.create_branch(&branch("a..b")).await;
    assert_eq!(refused, Err(GitError::NoBranchName));
    let none = repository.switch(&branch("other")).await;
    assert_eq!(none, Err(GitError::NoBranch));

    fs::write(folder.join("main.rs"), "mine\n").unwrap();
    let lost = repository.switch(&branch("main")).await;
    assert_eq!(lost, Err(GitError::WouldOverwrite));
    assert_eq!(
        fs::read_to_string(folder.join("main.rs")).unwrap(),
        "mine\n"
    );
    git(&folder, &["checkout", "main.rs"]);
    repository.switch(&branch("main")).await.unwrap();
    assert_eq!(
        fs::read_to_string(folder.join("main.rs")).unwrap(),
        "fn main() {}\n"
    );
}

#[tokio::test]
async fn should_send_commits_to_the_remote_and_take_them_from_there() {
    let disk = Disk::new();
    let (first, second) = disk.pair();
    commit_past(&first, "main.rs", "one\n");
    assert_eq!(at(&first).state().await.unwrap().ahead, 1);

    at(&first).push().await.unwrap();
    at(&second).fetch().await.unwrap();
    assert_eq!(at(&second).state().await.unwrap().behind, 1);
    at(&second).pull(PullKind::Usual).await.unwrap();

    assert_eq!(fs::read_to_string(second.join("main.rs")).unwrap(), "one\n");

    // A branch that the remote has not, and then one that is not here.
    at(&second).create_branch(&branch("faster")).await.unwrap();
    at(&second).push().await.unwrap();
    let upstream = at(&second).state().await.unwrap().upstream;
    assert_eq!(upstream.as_deref(), Some("origin/faster"));
    at(&first).fetch().await.unwrap();
    let branches = at(&first).branches().await.unwrap();
    assert!(
        branches
            .iter()
            .any(|one| one.name.as_str() == "origin/faster" && one.is_remote)
    );
    at(&first).switch(&branch("origin/faster")).await.unwrap();
    let state = at(&first).state().await.unwrap();
    assert_eq!(state.branch.as_deref(), Some("faster"));
    assert_eq!(state.upstream.as_deref(), Some("origin/faster"));
}

#[tokio::test]
async fn should_ask_how_to_put_two_sides_together_and_do_it_as_told() {
    let disk = Disk::new();
    let (first, second) = disk.pair();
    commit_past(&first, "one.rs", "one\n");
    commit_past(&second, "two.rs", "two\n");
    at(&first).push().await.unwrap();

    assert_eq!(at(&second).push().await, Err(GitError::Behind));
    assert_eq!(
        at(&second).pull(PullKind::Usual).await,
        Err(GitError::Diverged)
    );
    at(&second).pull(PullKind::Rebase).await.unwrap();

    assert!(second.join("one.rs").is_file() && second.join("two.rs").is_file());
    let state = at(&second).state().await.unwrap();
    assert_eq!((state.ahead, state.behind), (1, 0));
}

#[tokio::test]
async fn should_put_everything_back_when_both_sides_changed_the_same_lines() {
    let disk = Disk::new();
    let (first, second) = disk.pair();
    commit_past(&first, "main.rs", "one\n");
    commit_past(&second, "main.rs", "two\n");
    at(&first).push().await.unwrap();
    fs::write(second.join("notes.txt"), "mine\n").unwrap();
    let before = at(&second).state().await.unwrap().head;

    for kind in [PullKind::Merge, PullKind::Rebase] {
        assert_eq!(at(&second).pull(kind).await, Err(GitError::Conflict));

        let state = at(&second).state().await.unwrap();
        assert_eq!(state.head, before);
        assert!(!state.is_half_done);
        assert_eq!(fs::read_to_string(second.join("main.rs")).unwrap(), "two\n");
        assert!(second.join("notes.txt").is_file());
    }
}

#[tokio::test]
async fn should_wait_for_the_person_to_finish_what_they_began_elsewhere() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    git(&folder, &["switch", "-c", "other"]);
    commit_past(&folder, "main.rs", "other\n");
    git(&folder, &["switch", "main"]);
    commit_past(&folder, "main.rs", "main\n");
    let merge = Command::new("git")
        .current_dir(&folder)
        .args(["merge", "other"])
        .output();
    assert!(!merge.unwrap().status.success());

    let state = at(&folder).state().await.unwrap();

    assert!(state.is_half_done);
    assert_eq!(
        changes(&folder).await,
        [("main.rs".into(), ChangeKind::Conflicted)]
    );
    let refused = [
        at(&folder).commit(&message("Now"), &[way("main.rs")]).await,
        at(&folder).roll_back(&[way("main.rs")]).await,
        at(&folder).switch(&branch("other")).await,
        at(&folder).create_branch(&branch("third")).await,
        at(&folder).pull(PullKind::Merge).await,
    ];
    assert_eq!(refused, [const { Err(GitError::HalfDone) }; 5]);
}

#[tokio::test]
async fn should_say_why_nothing_goes_to_a_remote() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    assert_eq!(at(&folder).push().await, Err(GitError::NoRemote));
    assert_eq!(at(&folder).fetch().await, Err(GitError::NoRemote));

    git(&folder, &["remote", "add", "origin", "../nowhere"]);
    assert_eq!(at(&folder).push().await, Err(GitError::Unreachable));
    assert_eq!(
        at(&folder).pull(PullKind::Usual).await,
        Err(GitError::NoUpstream)
    );
}
