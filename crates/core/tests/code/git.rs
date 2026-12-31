//! Git in a codebase, with the Git of this machine and repositories of its own.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Command;

use serde_json::{from_value, json};
use strander_core::code::files::{CodeError, LARGEST_FILE};
use strander_core::code::git::{
    BranchName, ChangeKind, Commits, GitError, LabelKind, Message, PullKind, Repository,
};
use strander_core::foundation::values::{CommitId, Way};

use crate::program::put_program;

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
    put_program(path, &format!("#!/bin/sh\n{lines}\n"));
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

async fn found(folder: &Path, on: Option<&str>, find: Option<&str>, skip: u32) -> Commits {
    let find = find.map(|find| from_value(json!(find)).unwrap());
    let on = on.map(branch);
    let commits = at(folder)
        .commits(on.as_ref(), find.as_ref(), None, skip)
        .await;
    commits.unwrap()
}

fn subjects(commits: &Commits) -> Vec<&str> {
    let commits = commits.commits.iter();
    commits.map(|commit| commit.subject.as_str()).collect()
}

/// What `name` stands for in a repository.
fn hash(folder: &Path, name: &str) -> CommitId {
    from_value(json!(git(folder, &["rev-parse", name]).trim())).unwrap()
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

/// Puts a commit that says it is signed on the branch, without a program that signs.
fn signed_commit(folder: &Path) -> CommitId {
    let last = git(folder, &["cat-file", "commit", "HEAD"]);
    let (head, _) = last.split_once("\n\n").unwrap();
    let (tree, people) = head.split_once('\n').unwrap();
    let parent = git(folder, &["rev-parse", "HEAD"]);
    let signature = "gpgsig -----BEGIN PGP SIGNATURE-----\n \n AAAA\n -----END PGP SIGNATURE-----";
    let text = format!("{tree}\nparent {parent}{people}\n{signature}\n\nSigned\n");
    let file = folder.with_file_name("signed");
    fs::write(&file, text).unwrap();
    let file = file.to_str().unwrap();
    let id = git(
        folder,
        &["hash-object", "-t", "commit", "-w", "--no-filters", file],
    );
    git(folder, &["update-ref", "refs/heads/main", id.trim()]);
    from_value(json!(id.trim())).unwrap()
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
    for name in ["one.a", "one.x"] {
        fs::write(folder.join(name), "1").unwrap();
        git(&folder, &["add", name]);
    }
    fs::write(folder.join(".gitattributes"), "*.rs filter=own diff=own\n").unwrap();
    for setting in [
        "core.fsmonitor",
        "filter.own.clean",
        "filter.own.process",
        "diff.own.textconv",
        "diff.external",
        "core.pager",
        "core.sshCommand",
        "gpg.program",
    ] {
        git(&folder, &["config", setting, program]);
    }
    git(&folder, &["config", "filter.own.required", "true"]);
    // Names that a list of settings or an argument could tear apart, or not have at all.
    let mut config = fs::OpenOptions::new()
        .append(true)
        .open(folder.join(".git/config"))
        .unwrap();
    for name in [&b"a=b"[..], b"x\xffy"] {
        let parts = [
            b"[filter \"",
            name,
            b"\"]\n\tclean = ",
            program.as_bytes(),
            b"\n",
        ];
        config.write_all(&parts.concat()).unwrap();
    }
    let attributes = b"*.a filter=a=b\n*.x filter=x\xffy\n";
    fs::write(folder.join(".git/info/attributes"), attributes).unwrap();
    for name in ["one.a", "one.x"] {
        fs::write(folder.join(name), "2").unwrap();
    }
    git(&folder, &["config", "log.showSignature", "true"]);
    fs::write(folder.join("main.rs"), "fn main() { }\n").unwrap();
    script(&folder.join(".git/hooks/post-index-change"), program);

    let repository = at(&folder);
    let state = repository.state().await.unwrap();
    repository.committed(&way("main.rs")).await.unwrap();
    repository.branches().await.unwrap();
    let signed = signed_commit(&folder);
    let commits = found(&folder, None, None, 0).await;
    assert_eq!(subjects(&commits), ["Signed", "First"]);
    repository.commit_read(&signed).await.unwrap();
    let file = repository.file_of_commit(&signed, &way("main.rs")).await;
    assert!(file.unwrap().after.is_some());
    let blame = repository.blame(&signed, &way("main.rs")).await.unwrap();
    assert_eq!(blame.parts.len(), 1);

    assert_eq!(state.changes.len(), 4);
    let ran = fs::read_to_string(&mark);
    assert!(ran.is_err(), "it ran: {ran:?}");
}

#[tokio::test]
async fn should_do_nothing_in_a_repository_that_uses_the_files_of_another_folder() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    let other = folder.with_file_name("other");
    fs::create_dir(&other).unwrap();
    fs::write(other.join("main.rs"), "mine").unwrap();
    let (repository, ways) = (at(&folder), [way("main.rs")]);
    for lead in ["../../other", "../.."] {
        git(&folder, &["config", "core.worktree", lead]);

        assert!(repository.leads_elsewhere().await);
        assert_eq!(repository.state().await, Err(GitError::OtherFolder));
        let rolled = repository.roll_back(&ways).await;
        assert_eq!(rolled, Err(GitError::OtherFolder));
        let committed = repository.commit(&message("Mine"), &ways).await;
        assert_eq!(committed, Err(GitError::OtherFolder));
        assert_eq!(repository.fetch().await, Err(GitError::OtherFolder));
        let text = repository.committed(&ways[0]).await;
        assert!(matches!(text, Err(GitError::OtherFolder)));
    }
    assert_eq!(fs::read_to_string(other.join("main.rs")).unwrap(), "mine");
}

#[tokio::test]
async fn should_work_in_a_submodule_whose_settings_name_its_own_folder() {
    let disk = Disk::new();
    let around = disk.repository("around");
    disk.repository("part");
    let allow = "protocol.file.allow=always";
    git(&around, &["-c", allow, "submodule", "add", "../part"]);
    let part = around.join("part");
    set_up(&part);
    let own = git(&part, &["config", "core.worktree"]);
    assert_eq!(own.trim(), "../../../part");

    fs::write(part.join("main.rs"), "fn main() { }\n").unwrap();

    assert!(!at(&part).leads_elsewhere().await);
    let changed = [("main.rs".to_owned(), ChangeKind::Modified)];
    assert_eq!(changes(&part).await, changed);
    at(&part).roll_back(&[way("main.rs")]).await.unwrap();
    assert_eq!(changes(&part).await, []);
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

    repository
        .create_branch(&branch("faster"), None)
        .await
        .unwrap();
    commit_past(&folder, "main.rs", "fn main() { fast() }\n");

    let state = repository.state().await.unwrap();
    assert_eq!(state.branch.as_deref(), Some("faster"));
    let again = repository.create_branch(&branch("main"), None).await;
    assert_eq!(again, Err(GitError::BranchTaken));
    let refused = repository.create_branch(&branch("a..b"), None).await;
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
    at(&second)
        .create_branch(&branch("faster"), None)
        .await
        .unwrap();
    at(&second).push().await.unwrap();
    let upstream = at(&second).state().await.unwrap().upstream;
    assert_eq!(upstream.as_deref(), Some("origin/faster"));
    at(&first).fetch().await.unwrap();
    let branches = at(&first).branches().await.unwrap();
    assert!(
        branches
            .iter()
            .any(|one| one.name.as_str() == "origin/faster" && one.is_remote && !one.is_here)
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
        let Err(GitError::Conflict { files, said }) = at(&second).pull(kind).await else {
            panic!("both sides changed the same line");
        };
        assert_eq!(files, [way("main.rs")]);
        assert!(said.contains("CONFLICT"), "{said}");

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
        at(&folder).create_branch(&branch("third"), None).await,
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

#[tokio::test]
async fn should_list_the_commits_of_every_branch_or_of_one() {
    let disk = Disk::new();
    let folder = disk.empty("shop");
    assert_eq!(found(&folder, None, None, 0).await, Commits::default());

    let (folder, _) = disk.pair();
    git(&folder, &["tag", "v1"]);
    git(&folder, &["switch", "-c", "faster"]);
    commit_past(&folder, "main.rs", "faster\n");

    let all = found(&folder, None, None, 0).await;
    assert_eq!(subjects(&all), ["Elsewhere", "First"]);
    assert_eq!(all.next, None);
    let [last, first] = &all.commits[..] else {
        panic!("there are two");
    };
    assert_eq!(
        (last.id.clone(), &*last.author),
        (hash(&folder, "HEAD"), "Someone")
    );
    assert_eq!(last.parents, std::slice::from_ref(&first.id));
    let mut labels: Vec<_> = (first.labels.iter())
        .map(|label| (label.name.as_str(), label.kind))
        .collect();
    labels.sort_unstable_by_key(|(name, _)| *name);
    assert_eq!(
        labels,
        [
            ("main", LabelKind::Branch),
            ("origin/main", LabelKind::Remote),
            ("v1", LabelKind::Tag)
        ]
    );
    for name in ["main", "origin/main"] {
        assert_eq!(
            subjects(&found(&folder, Some(name), None, 0).await),
            ["First"]
        );
    }
    let tag = branch("v1");
    let none = at(&folder).commits(Some(&tag), None, None, 0).await;
    assert_eq!(none, Err(GitError::NoBranch));
}

#[tokio::test]
async fn should_find_a_commit_by_its_message_or_by_the_start_of_its_hash() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    for text in ["Ask [once]\n\nNot twice.", "--all of it"] {
        git(&folder, &["commit", "--allow-empty", "-m", text]);
    }

    for (find, expected) in [
        ("[ONCE]", "Ask [once]"),
        ("twice", "Ask [once]"),
        ("--all", "--all of it"),
    ] {
        assert_eq!(
            subjects(&found(&folder, None, Some(find), 0).await),
            [expected]
        );
    }
    assert!(found(&folder, None, Some(".*"), 0).await.commits.is_empty());
    let first = hash(&folder, "HEAD~2");
    let start = first.as_str()[..7].to_uppercase();
    assert_eq!(
        subjects(&found(&folder, None, Some(&start), 0).await),
        ["First"]
    );
    git(&folder, &["branch", "beef", "HEAD~1"]);
    assert!(
        found(&folder, None, Some("beef"), 0)
            .await
            .commits
            .is_empty()
    );
}

#[tokio::test]
async fn should_give_many_commits_in_parts() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    let mut input = String::new();
    for number in 1..=450 {
        let from = if number == 1 {
            "from refs/heads/main^0\n"
        } else {
            ""
        };
        input += &format!(
            "commit refs/heads/main\ncommitter A <a@b> {} +0000\ndata <<END\nNumber {number}\nEND\n{from}\n",
            2_000_000_000 + number
        );
    }
    let file = folder.with_file_name("stream");
    fs::write(&file, input).unwrap();
    let import = Command::new("git")
        .current_dir(&folder)
        .args(["fast-import", "--quiet"])
        .stdin(fs::File::open(file).unwrap())
        .status();
    assert!(import.unwrap().success());

    let mut all = Vec::new();
    let mut next = Some(0);
    while let Some(skip) = next {
        let part = found(&folder, None, None, skip).await;
        assert!(part.commits.len() <= 200);
        next = part.next;
        all.extend(part.commits);
    }

    assert_eq!(all.len(), 451);
    assert_eq!(
        (&*all[0].subject, &*all[450].subject),
        ("Number 450", "First")
    );
}

#[tokio::test]
async fn should_say_what_a_commit_changed_and_give_both_states_of_a_file() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    git(&folder, &["mv", "main.rs", "a *.rs"]);
    git(&folder, &["commit", "-m", "Move\n\nIt says more.\n"]);
    git(&folder, &["switch", "-c", "other", "HEAD~1"]);
    commit_past(&folder, "main.rs", "other\n");
    commit_past(&folder, "other.rs", "");
    git(&folder, &["switch", "main"]);
    git(&folder, &["merge", "-s", "ours", "-m", "Merge", "other"]);
    let repository = at(&folder);
    let read = async |name: &str| {
        let read = repository.commit_read(&hash(&folder, name)).await.unwrap();
        let changes = read.changes.into_iter();
        let changes: Vec<_> = changes
            .map(|change| (change.path.as_str().to_owned(), change.kind))
            .collect();
        (read.message, changes)
    };

    let (added, removed) = (ChangeKind::Added, ChangeKind::Removed);
    assert_eq!(
        read("main~2").await,
        ("First".into(), vec![("main.rs".into(), added)])
    );
    assert_eq!(
        read("main~1").await,
        (
            "Move\n\nIt says more.".into(),
            vec![("a *.rs".into(), added), ("main.rs".into(), removed)]
        )
    );
    assert_eq!(read("main").await, ("Merge".into(), vec![]));

    let file = async |name: &str, path: &str| {
        let id = hash(&folder, name);
        let file = repository.file_of_commit(&id, &way(path)).await.unwrap();
        (file.before, file.after)
    };
    let text = Some("fn main() {}\n".to_owned());
    assert_eq!(file("main~2", "main.rs").await, (None, text.clone()));
    assert_eq!(file("main~1", "main.rs").await, (text.clone(), None));
    assert_eq!(
        file("other~1", "main.rs").await,
        (text, Some("other\n".into()))
    );

    let gone: CommitId = from_value(json!("1".repeat(40))).unwrap();
    assert_eq!(repository.commit_read(&gone).await, Err(GitError::NoCommit));
}

#[tokio::test]
async fn should_list_the_worktrees_and_read_what_was_changed_in_one() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    let agent = folder.with_file_name("of an agent");
    git(
        &folder,
        &["worktree", "add", "-b", "faster", agent.to_str().unwrap()],
    );
    commit_past(&agent, "new.rs", "new\n");
    fs::write(agent.join("main.rs"), "changed\n").unwrap();
    fs::remove_file(agent.join("new.rs")).unwrap();
    fs::write(agent.join(".git-not"), "").unwrap();

    for (from, linked) in [(&folder, 0), (&agent, 1)] {
        let repository = at(from);
        let worktrees = repository.worktrees().await.unwrap();
        let about = worktrees.iter().map(|one| {
            let subject = &one.commit.as_ref().unwrap().subject;
            (one.branch.as_deref().unwrap(), subject.as_str())
        });
        assert_eq!(
            about.collect::<Vec<_>>(),
            [("main", "First"), ("faster", "Elsewhere")]
        );
        assert!(worktrees[linked].is_linked && !worktrees[1 - linked].is_linked);
        let main = repository.worktree(&worktrees[0].id).await;
        assert_eq!(main.as_ref(), Ok(&folder));
        let found = repository.worktree(&worktrees[1].id).await.unwrap();
        assert_eq!(found, agent);

        let there = at(&found);
        let state = there.changes().await.unwrap();
        assert_eq!(state.branch.as_deref(), Some("faster"));
        assert_eq!(state.changes.len(), 3);
        let file = there.file_now(&way("main.rs")).await.unwrap();
        assert_eq!(
            (file.before.as_deref(), file.after.as_deref()),
            (Some("fn main() {}\n"), Some("changed\n"))
        );
        let gone = there.file_now(&way("new.rs")).await.unwrap();
        assert_eq!((gone.before.as_deref(), gone.after), (Some("new\n"), None));
    }

    fs::rename(&agent, folder.with_file_name("moved")).unwrap();
    let worktrees = at(&folder).worktrees().await.unwrap();
    assert!(worktrees[1].is_gone);
    let gone = at(&folder).worktree(&worktrees[1].id).await;
    assert_eq!(gone, Err(GitError::NoWorktree));
}

#[tokio::test]
async fn should_take_no_folder_for_a_worktree_that_does_not_name_the_repository_too() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    let agent = folder.with_file_name("agent");
    git(&folder, &["worktree", "add", agent.to_str().unwrap()]);
    let another = disk.repository("another");
    let own = disk.repository("own");
    let theirs = own.with_file_name("theirs");
    git(&own, &["worktree", "add", theirs.to_str().unwrap()]);
    let plain = folder.with_file_name("plain");
    fs::create_dir(&plain).unwrap();
    let linked = folder.with_file_name("linked");
    fs::create_dir(&linked).unwrap();
    std::os::unix::fs::symlink(folder.join(".git"), linked.join(".git")).unwrap();

    // What came with a repository can say that any folder is one of its worktrees.
    let says = folder.join(".git/worktrees/agent/gitdir");
    for place in [&another, &theirs, &plain, &linked] {
        fs::write(&says, format!("{}\n", place.join(".git").display())).unwrap();
        let worktrees = at(&folder).worktrees().await.unwrap();
        let named = worktrees.iter().find(|one| Path::new(&one.folder) == place);
        let named = named.expect("the repository names it");

        let found = at(&folder).worktree(&named.id).await;

        assert_eq!(found, Err(GitError::NoWorktree), "{place:?}");
    }
}

#[tokio::test]
async fn should_give_the_commits_of_one_author() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    let ada = "Ada [L] <ada@example.com>";
    for (author, text) in [(ada, "Hers"), ("Bob <bob@example.com>", "Ask Ada")] {
        let author = format!("--author={author}");
        git(&folder, &["commit", "--allow-empty", &author, "-m", text]);
    }
    fs::write(folder.join(".mailmap"), "Countess <ada@example.com>\n").unwrap();
    let hers = hash(&folder, "HEAD~1");
    let by = async |author: &str, find: Option<&str>| {
        let author = from_value(json!(author)).unwrap();
        let find = find.map(|find| from_value(json!(find)).unwrap());
        let repository = at(&folder);
        let found = repository.commits(None, find.as_ref(), Some(&author), 0);
        found.await.unwrap()
    };

    for author in ["ada", "Ada [L]", "ada@example"] {
        assert_eq!(subjects(&by(author, None).await), ["Hers"], "{author}");
    }
    assert_eq!(subjects(&by("bob", Some("ada")).await), ["Ask Ada"]);
    assert!(by("ada", Some("ask")).await.commits.is_empty());
    let start = Some(&hers.as_str()[..8]);
    assert_eq!(subjects(&by("ada", start).await), ["Hers"]);
    assert!(by("bob", start).await.commits.is_empty());
    assert!(by(".*", None).await.commits.is_empty());
}

#[tokio::test]
async fn should_start_a_branch_at_a_commit() {
    let disk = Disk::new();
    let folder = disk.repository("shop");
    commit_past(&folder, "main.rs", "second\n");
    let first = hash(&folder, "HEAD~1");
    let (repository, name) = (at(&folder), branch("before"));

    fs::write(folder.join("main.rs"), "mine\n").unwrap();
    let lost = repository.create_branch(&name, Some(&first));
    assert_eq!(lost.await, Err(GitError::WouldOverwrite));
    assert_eq!(repository.branches().await.unwrap().len(), 1);
    git(&folder, &["checkout", "main.rs"]);

    let made = repository.create_branch(&name, Some(&first));
    made.await.unwrap();

    let state = repository.state().await.unwrap();
    assert_eq!(state.branch.as_deref(), Some("before"));
    assert_eq!(hash(&folder, "HEAD"), first);
    assert_eq!(
        fs::read_to_string(folder.join("main.rs")).unwrap(),
        "fn main() {}\n"
    );
}

#[tokio::test]
async fn should_say_which_commit_wrote_each_line_also_under_another_name() {
    let disk = Disk::new();
    let folder = disk.empty("shop");
    commit_past(&folder, "main.rs", "one\ntwo\nthree\nfour\nfive\n");
    git(&folder, &["mv", "main.rs", "a *.rs"]);
    git(&folder, &["commit", "-m", "Move"]);
    commit_past(&folder, "a *.rs", "one\n2\nthree\nfour\nfive\n");
    // What is not committed is nobody's.
    fs::write(folder.join("a *.rs"), "mine\n").unwrap();
    let repository = at(&folder);
    let (first, last) = (hash(&folder, "main~2"), hash(&folder, "main"));

    let blame = repository.blame(&last, &way("a *.rs")).await.unwrap();

    let parts = blame.parts.iter().map(|part| {
        let commit = &blame.commits[part.commit as usize];
        (commit.id.clone(), part.from, part.count)
    });
    assert_eq!(
        parts.collect::<Vec<_>>(),
        [(first.clone(), 1, 1), (last.clone(), 2, 1), (first, 3, 3)]
    );
    assert_eq!(blame.commits[0].author, "Someone");
    assert!(blame.commits[0].authored_at.is_some());
    let gone = repository.blame(&last, &way("main.rs")).await;
    assert!(matches!(gone, Err(GitError::Refused(_))), "{gone:?}");
}
