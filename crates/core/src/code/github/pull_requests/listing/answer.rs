use std::collections::HashSet;

use serde::Deserialize;
use time::OffsetDateTime;

use super::{PullRequest, PullRequestState, PullRequests, without_repeats};
use crate::code::github::pull_requests::ReviewDecision;
use crate::code::github::pull_requests::answer::{
    Actor, Mergeable, Nodes, Page, check_state, line, name_of,
};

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

#[derive(Deserialize)]
struct Rollup {
    state: String,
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
