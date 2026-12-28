use serde::Deserialize;
use time::OffsetDateTime;

use super::{Check, CommitOfPullRequest, PullRequestRead, Remark, RemarkKind, Reply};
use crate::code::github::pull_requests::answer::{
    Actor, Mergeable, Page, check_state, line, name_of,
};
use crate::code::github::pull_requests::listing::PullRequestState;
use crate::code::github::pull_requests::{CheckState, ReviewDecision};
use crate::foundation::values::{CommitId, Way};
use crate::records::DiffSide;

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
pub(super) struct Comment {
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
