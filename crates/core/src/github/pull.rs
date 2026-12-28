use std::collections::HashSet;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use super::without_repeats;
use crate::code::Way;
use crate::git::{ChangeKind, CommitId};
use crate::records::DiffSide;
use crate::values::turns_direction;

/// The longest title or name that is shown, in characters.
const LONGEST_LINE: usize = 500;

/// The open pull requests of a repository, each in one place, and those that were changed last first.
#[derive(Debug, Default, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PullRequests {
    /// The name of the person on GitHub.
    pub viewer: String,
    /// Those that wait for the person's review.
    pub waiting: Vec<PullRequest>,
    /// Those that the person made.
    pub own: Vec<PullRequest>,
    pub others: Vec<PullRequest>,
    /// Whether there are more than are listed.
    pub is_cut: bool,
}

/// A pull request as a list shows it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PullRequest {
    pub number: u32,
    pub title: String,
    pub author: String,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
    pub state: PullRequestState,
    pub is_draft: bool,
    /// Whether it cannot be merged because of what the other branch got since. GitHub can need a moment to know.
    pub has_conflicts: bool,
    pub decision: Option<ReviewDecision>,
    /// What all of its checks come to, or nothing when it has none.
    pub checks: Option<CheckState>,
}

/// What the reviews of a pull request come to, where the repository asks for some.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all(serialize = "camelCase", deserialize = "SCREAMING_SNAKE_CASE"))]
#[ts(export, rename_all = "camelCase")]
pub enum ReviewDecision {
    Approved,
    ChangesRequested,
    ReviewRequired,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum CheckState {
    Passed,
    Failed,
    Running,
    /// It had nothing to do.
    Skipped,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all(serialize = "lowercase", deserialize = "UPPERCASE"))]
#[ts(export, rename_all = "lowercase")]
pub enum PullRequestState {
    Open,
    Merged,
    Closed,
}

/// A pull request with all that is said of it. Its files are read by themselves.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PullRequestRead {
    pub number: u32,
    pub title: String,
    pub author: String,
    /// Whether the person made it.
    pub is_own: bool,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    pub state: PullRequestState,
    pub is_draft: bool,
    /// What it says of itself, in Markdown.
    pub text: String,
    /// The branch that it comes from, with its owner when that is in another repository.
    pub from: String,
    /// The branch that it goes into.
    pub into: String,
    /// The last commit of the branch that it goes into, and its own.
    #[ts(type = "string")]
    pub base: CommitId,
    #[ts(type = "string")]
    pub head: CommitId,
    /// Nothing while GitHub does not know it yet.
    pub has_conflicts: Option<bool>,
    pub decision: Option<ReviewDecision>,
    pub additions: u32,
    pub deletions: u32,
    pub file_count: u32,
    pub checks: Vec<Check>,
    /// The last ones, the oldest of these first.
    pub commits: Vec<CommitOfPullRequest>,
    /// What was said last, the oldest of it first.
    pub remarks: Vec<Remark>,
    /// Whether it has more checks, commits or remarks than are here.
    pub is_cut: bool,
}

#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct Check {
    pub name: String,
    pub state: CheckState,
}

#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CommitOfPullRequest {
    #[ts(type = "string")]
    pub id: CommitId,
    pub subject: String,
    pub author: String,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub authored_at: OffsetDateTime,
}

/// Something that was said about a pull request, and what others answered to it.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Remark {
    pub kind: RemarkKind,
    pub author: String,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub at: OffsetDateTime,
    /// In Markdown. A review can say nothing but its decision.
    pub text: String,
    /// The file that it is about.
    #[ts(type = "string | null")]
    pub path: Option<Way>,
    /// The line there. Nothing when it is about the whole file.
    pub line: Option<u32>,
    /// Which state of the file that line is in.
    pub side: DiffSide,
    /// Whether somebody marked it as done.
    pub is_resolved: bool,
    /// Whether the line was changed since.
    pub is_outdated: bool,
    pub replies: Vec<Reply>,
    /// Whether it has more answers than are here.
    pub is_cut: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum RemarkKind {
    Comment,
    /// About a file.
    OnFile,
    /// A review without a decision.
    Reviewed,
    Approved,
    ChangesRequested,
    /// A review that no longer counts.
    Dismissed,
}

#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct Reply {
    pub author: String,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub at: OffsetDateTime,
    pub text: String,
}

/// The files that a pull request changes.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PullRequestFiles {
    /// The commit that they are compared with: where the branch left the one that it goes into.
    #[ts(type = "string")]
    pub base: CommitId,
    pub files: Vec<FileOfPullRequest>,
    /// Whether there are more than are listed.
    pub is_cut: bool,
}

#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FileOfPullRequest {
    #[ts(type = "string")]
    pub path: Way,
    /// The name that it had before, when it has another one.
    #[ts(type = "string | null")]
    pub path_before: Option<Way>,
    pub kind: ChangeKind,
    pub additions: u32,
    pub deletions: u32,
    /// Where GitHub takes a comment. It has none for a file that is too large for it, or no text.
    pub hunks: Vec<Hunk>,
}

/// A change with a few lines around it: from which line on, and how many, before it and after it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Hunk {
    pub before: u32,
    pub before_count: u32,
    pub after: u32,
    pub after_count: u32,
}

// What GitHub answers, as far as it is asked for.

#[derive(Deserialize)]
struct Nodes<T> {
    nodes: Vec<Option<T>>,
}

impl<T> Nodes<T> {
    fn all(self) -> impl Iterator<Item = T> {
        self.nodes.into_iter().flatten()
    }
}

/// A part of a list that can be longer.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Page<T> {
    page_info: PageInfo,
    nodes: Vec<Option<T>>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", default)]
#[derive(Default)]
struct PageInfo {
    has_next_page: bool,
    has_previous_page: bool,
}

impl<T> Page<T> {
    /// What is in it. `is_cut` learns whether there is more.
    fn all(self, is_cut: &mut bool) -> impl Iterator<Item = T> {
        *is_cut |= self.page_info.has_next_page || self.page_info.has_previous_page;
        self.nodes.into_iter().flatten()
    }
}

/// Who made something. Nobody when their account is gone.
#[derive(Deserialize)]
struct Actor {
    login: String,
}

/// The name that GitHub itself shows for an account that is gone.
fn name_of(actor: Option<Actor>) -> String {
    actor.map_or("ghost".into(), |actor| line(&actor.login))
}

/// A text of somebody else in one line, without what nobody sees or what turns its direction.
pub(super) fn line(text: &str) -> String {
    let signs = text.chars().filter(|sign| !turns_direction(*sign));
    let signs = signs.map(|sign| if sign.is_control() { ' ' } else { sign });
    signs.take(LONGEST_LINE).collect()
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct List {
    viewer: Actor,
    repository: Option<OpenOnes>,
    #[serde(default)]
    waiting: Option<Nodes<Row>>,
    #[serde(default)]
    own: Option<Nodes<Row>>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct OpenOnes {
    pull_requests: Page<Row>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Row {
    number: u32,
    title: String,
    author: Option<Actor>,
    #[serde(with = "time::serde::rfc3339")]
    updated_at: OffsetDateTime,
    state: PullRequestState,
    is_draft: bool,
    mergeable: Mergeable,
    review_decision: Option<ReviewDecision>,
    status_check_rollup: Option<Rollup>,
}

#[derive(Clone, Copy, PartialEq, Eq, Deserialize)]
enum Mergeable {
    #[serde(rename = "MERGEABLE")]
    Yes,
    #[serde(rename = "CONFLICTING")]
    Conflicting,
    #[serde(other)]
    Unknown,
}

#[derive(Deserialize)]
struct Rollup {
    state: String,
}

/// What the words of GitHub for a check come to.
fn check_state(state: &str) -> CheckState {
    match state {
        "SUCCESS" => CheckState::Passed,
        "NEUTRAL" | "SKIPPED" | "STALE" => CheckState::Skipped,
        "PENDING" | "EXPECTED" => CheckState::Running,
        _ => CheckState::Failed,
    }
}

impl List {
    /// Nothing when GitHub does not show the repository.
    pub(super) fn read(self) -> Option<PullRequests> {
        let mut is_cut = false;
        let open = self.repository?.pull_requests.all(&mut is_cut);
        let open: Vec<_> = open.map(Row::read).collect();
        let found = |nodes: Option<Nodes<Row>>| -> Vec<_> {
            nodes.map_or(vec![], |nodes| nodes.all().map(Row::read).collect())
        };
        let mut seen = HashSet::new();
        let mut waiting = without_repeats(found(self.waiting), &mut seen);
        let mut own = without_repeats(found(self.own), &mut seen);
        let others = without_repeats(open, &mut seen);
        for list in [&mut waiting, &mut own] {
            list.sort_by_key(|one| std::cmp::Reverse(one.updated_at));
        }
        Some(PullRequests {
            viewer: line(&self.viewer.login),
            waiting,
            own,
            others,
            is_cut,
        })
    }
}

impl Row {
    pub(super) fn read(self) -> PullRequest {
        PullRequest {
            number: self.number,
            title: line(&self.title),
            author: name_of(self.author),
            updated_at: self.updated_at,
            state: self.state,
            is_draft: self.is_draft,
            has_conflicts: self.mergeable == Mergeable::Conflicting,
            decision: self.review_decision,
            checks: (self.status_check_rollup).map(|rollup| check_state(&rollup.state)),
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct OnePullRequest {
    pub(super) pull_request: Option<Whole>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Whole {
    number: u32,
    title: String,
    author: Option<Actor>,
    viewer_did_author: bool,
    #[serde(with = "time::serde::rfc3339")]
    created_at: OffsetDateTime,
    state: PullRequestState,
    is_draft: bool,
    body: String,
    is_cross_repository: bool,
    head_repository_owner: Option<Actor>,
    head_ref_name: String,
    head_ref_oid: CommitId,
    base_ref_name: String,
    base_ref_oid: CommitId,
    mergeable: Mergeable,
    review_decision: Option<ReviewDecision>,
    additions: u32,
    deletions: u32,
    changed_files: u32,
    status_check_rollup: Option<Contexts>,
    commits: Page<CommitNode>,
    comments: Page<Comment>,
    reviews: Option<Page<Review>>,
    review_threads: Page<Thread>,
}

#[derive(Deserialize)]
struct Contexts {
    contexts: Page<Context>,
}

#[derive(Deserialize)]
#[serde(tag = "__typename")]
enum Context {
    #[serde(rename_all = "camelCase")]
    CheckRun {
        name: String,
        status: String,
        conclusion: Option<String>,
        check_suite: Option<CheckSuite>,
    },
    StatusContext {
        context: String,
        state: String,
    },
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CheckSuite {
    workflow_run: Option<WorkflowRun>,
}

#[derive(Deserialize)]
struct WorkflowRun {
    workflow: Workflow,
}

#[derive(Deserialize)]
struct Workflow {
    name: String,
}

#[derive(Deserialize)]
struct CommitNode {
    commit: CommitOnGitHub,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CommitOnGitHub {
    oid: CommitId,
    message_headline: String,
    #[serde(with = "time::serde::rfc3339")]
    authored_date: OffsetDateTime,
    author: Option<Author>,
}

#[derive(Deserialize)]
struct Author {
    name: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Comment {
    author: Option<Actor>,
    #[serde(with = "time::serde::rfc3339")]
    created_at: OffsetDateTime,
    body: String,
    /// Nothing for one that was sent, and `PENDING` for one of the person's that was not.
    #[serde(default)]
    state: Option<String>,
    /// Whether somebody hid it, such as spam.
    is_minimized: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Review {
    author: Option<Actor>,
    #[serde(with = "time::serde::rfc3339::option")]
    submitted_at: Option<OffsetDateTime>,
    state: String,
    body: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Thread {
    path: String,
    line: Option<u32>,
    original_line: Option<u32>,
    diff_side: String,
    is_resolved: bool,
    is_outdated: bool,
    comments: Page<Comment>,
}

impl Whole {
    pub(super) fn read(self) -> PullRequestRead {
        let mut is_cut = false;
        let from = line(&self.head_ref_name);
        let checks = (self.status_check_rollup)
            .map(|rollup| (rollup.contexts.all(&mut is_cut).map(Context::read)).collect());
        let commits = (self.commits.all(&mut is_cut))
            .map(|CommitNode { commit }| CommitOfPullRequest {
                id: commit.oid,
                subject: line(&commit.message_headline),
                author: (commit.author.and_then(|author| author.name))
                    .map_or(String::new(), |name| line(&name)),
                authored_at: commit.authored_date,
            })
            .collect();
        let mut remarks: Vec<_> = (self.comments.all(&mut is_cut))
            .filter(Comment::is_shown)
            .map(|comment| Remark::plain(RemarkKind::Comment, comment.read()))
            .collect();
        if let Some(reviews) = self.reviews {
            remarks.extend(reviews.all(&mut is_cut).filter_map(Review::read));
        }
        remarks.extend((self.review_threads.all(&mut is_cut)).filter_map(Thread::read));
        remarks.sort_by_key(|remark| remark.at);
        PullRequestRead {
            number: self.number,
            title: line(&self.title),
            author: name_of(self.author),
            is_own: self.viewer_did_author,
            created_at: self.created_at,
            state: self.state,
            is_draft: self.is_draft,
            text: self.body,
            from: if self.is_cross_repository {
                format!("{}:{from}", name_of(self.head_repository_owner))
            } else {
                from
            },
            into: line(&self.base_ref_name),
            base: self.base_ref_oid,
            head: self.head_ref_oid,
            has_conflicts: match self.mergeable {
                Mergeable::Yes => Some(false),
                Mergeable::Conflicting => Some(true),
                Mergeable::Unknown => None,
            },
            decision: self.review_decision,
            additions: self.additions,
            deletions: self.deletions,
            file_count: self.changed_files,
            checks: checks.unwrap_or_default(),
            commits,
            remarks,
            is_cut,
        }
    }
}

impl Context {
    fn read(self) -> Check {
        match self {
            Self::StatusContext { context, state } => Check {
                name: line(&context),
                state: check_state(&state),
            },
            Self::CheckRun {
                name,
                status,
                conclusion,
                check_suite,
            } => {
                let workflow = check_suite.and_then(|suite| suite.workflow_run);
                let workflow = workflow.map(|run| format!("{} / ", run.workflow.name));
                Check {
                    name: line(&(workflow.unwrap_or_default() + &name)),
                    state: match conclusion {
                        Some(conclusion) if status == "COMPLETED" => check_state(&conclusion),
                        _ => CheckState::Running,
                    },
                }
            }
        }
    }
}

impl Comment {
    fn is_shown(&self) -> bool {
        !self.is_minimized && self.state.as_deref() != Some("PENDING")
    }

    fn read(self) -> Reply {
        Reply {
            author: name_of(self.author),
            at: self.created_at,
            text: self.body,
        }
    }
}

impl Remark {
    fn plain(kind: RemarkKind, Reply { author, at, text }: Reply) -> Self {
        Self {
            kind,
            author,
            at,
            text,
            path: None,
            line: None,
            side: DiffSide::After,
            is_resolved: false,
            is_outdated: false,
            replies: vec![],
            is_cut: false,
        }
    }
}

impl Review {
    /// Nothing for one that says nothing by itself, because all it has are remarks on files.
    fn read(self) -> Option<Remark> {
        let kind = match &*self.state {
            "APPROVED" => RemarkKind::Approved,
            "CHANGES_REQUESTED" => RemarkKind::ChangesRequested,
            "DISMISSED" => RemarkKind::Dismissed,
            _ if self.body.trim().is_empty() => return None,
            _ => RemarkKind::Reviewed,
        };
        let said = Reply {
            author: name_of(self.author),
            at: self.submitted_at?,
            text: self.body,
        };
        Some(Remark::plain(kind, said))
    }
}

impl Thread {
    fn read(self) -> Option<Remark> {
        let mut is_cut = false;
        let comments = self.comments.all(&mut is_cut).filter(Comment::is_shown);
        let mut said = comments.map(Comment::read).collect::<Vec<_>>().into_iter();
        Some(Remark {
            path: Way::parse(&self.path).ok(),
            line: self.line.or(self.original_line),
            side: if self.diff_side == "LEFT" {
                DiffSide::Before
            } else {
                DiffSide::After
            },
            is_resolved: self.is_resolved,
            is_outdated: self.is_outdated,
            is_cut,
            ..Remark::plain(RemarkKind::OnFile, said.next()?)
        })
        .map(|remark| Remark {
            replies: said.collect(),
            ..remark
        })
    }
}

/// The commit where two branches parted.
#[derive(Deserialize)]
pub(super) struct Parted {
    pub(super) sha: String,
}

/// A file as GitHub's REST gives it.
#[derive(Deserialize)]
pub(super) struct File {
    filename: String,
    status: String,
    previous_filename: Option<String>,
    additions: u32,
    deletions: u32,
    hunks: Vec<[u32; 4]>,
}

impl File {
    /// Nothing for a name that no way has.
    pub(super) fn read(self) -> Option<FileOfPullRequest> {
        // A copy is a new file, whatever it was made of.
        let before = self.previous_filename.filter(|_| self.status == "renamed");
        Some(FileOfPullRequest {
            path: Way::parse(&self.filename).ok()?,
            path_before: before.and_then(|path| Way::parse(&path).ok()),
            kind: match &*self.status {
                "added" | "copied" => ChangeKind::Added,
                "removed" => ChangeKind::Removed,
                _ => ChangeKind::Modified,
            },
            additions: self.additions,
            deletions: self.deletions,
            hunks: (self.hunks.into_iter())
                .map(|[before, before_count, after, after_count]| Hunk {
                    before,
                    before_count,
                    after,
                    after_count,
                })
                .collect(),
        })
    }
}
