//! The pull requests of a repository, as a `gh` gives them that only repeats what a test tells it.

use std::fs;
use std::path::PathBuf;

use serde_json::{Value, from_value, json, to_value};
use strander_core::code::files::CodeError;
use strander_core::code::git::BranchName;
use strander_core::code::github::{
    AnswerError, CreateError, GitHub, GitHubError, NewPullRequest, SendError, Verdict, answer,
    create, mark_viewed, send as send_review, start,
};
use strander_core::foundation::values::{CommitId, GitHubRepository, Id, Line, Way};
use strander_core::records::{
    Codebase, Colour, FolderOnMac, MOST_REVIEW_COMMENTS, RecordError, Records, ReviewAt,
    ReviewSpot, TicketSpot, TrackerAt, TrackerKey,
};
use tempfile::TempDir;

use crate::program::put_program;

const BASE: &str = "4f1c2ab84f1c2ab84f1c2ab84f1c2ab84f1c2ab8";
const HEAD: &str = "9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b";
const PARTED: &str = "1111111111111111111111111111111111111111";

/// A `gh` that answers with files, by the order in which it is asked, and keeps what it was asked.
struct Fake {
    folder: TempDir,
}

impl Fake {
    fn new() -> Self {
        let folder = tempfile::tempdir().unwrap();
        let fake = Self { folder };
        let place = fake.folder.path().display();
        let script = format!(
            "#!/bin/sh\ncd '{place}'\n\
             n=$(cat count 2>/dev/null || echo 0)\necho $((n + 1)) > count\n\
             printf '%s\\n' \"$@\" > args$n\nenv > env$n\n\
             case \"$*\" in *--input*) cat > input$n;; esac\n\
             cat error$n >&2 2>/dev/null\ncat answer$n 2>/dev/null\nexit $(cat code$n 2>/dev/null || echo 0)\n"
        );
        put_program(&fake.at("gh"), &script);
        fake
    }

    fn at(&self, name: &str) -> PathBuf {
        self.folder.path().join(name)
    }

    fn gh(&self) -> GitHub {
        GitHub::with(self.at("gh"))
    }

    fn answers(&self, number: usize, answer: &Value) {
        fs::write(self.at(&format!("answer{number}")), answer.to_string()).unwrap();
    }

    fn fails(&self, number: usize, code: u8, error: &str) {
        fs::write(self.at(&format!("code{number}")), code.to_string()).unwrap();
        fs::write(self.at(&format!("error{number}")), error).unwrap();
    }

    fn read(&self, name: &str) -> String {
        fs::read_to_string(self.at(name)).unwrap()
    }
}

fn shop() -> GitHubRepository {
    GitHubRepository::parse("acme/shop").unwrap()
}

fn commit(id: &str) -> CommitId {
    serde_json::from_value(json!(id)).unwrap()
}

fn row(number: u32, more: &Value) -> Value {
    let mut row = json!({"number": number, "title": format!("Change {number}"), "author": {"login": "lena"},
        "updatedAt": "2026-12-01T08:00:00Z", "state": "OPEN", "isDraft": false, "mergeable": "MERGEABLE",
        "isCrossRepository": false, "headRepositoryOwner": {"login": "acme"}, "headRefName": "faster",
        "baseRefName": "main", "labels": {"nodes": []}, "latestOpinionatedReviews": {"nodes": []},
        "reviewDecision": null, "statusCheckRollup": null});
    for (name, value) in more.as_object().unwrap() {
        row[name] = value.clone();
    }
    row
}

#[tokio::test]
async fn should_list_each_open_pull_request_once_and_ask_about_the_one_repository_alone() {
    let fake = Fake::new();
    let waiting = row(
        7,
        &json!({"title": "Ask \u{202e}ecno\n<b>", "mergeable": "CONFLICTING",
        "reviewDecision": "CHANGES_REQUESTED", "statusCheckRollup": {"state": "FAILURE"},
        "isCrossRepository": true, "headRepositoryOwner": {"login": "lena"},
        "labels": {"nodes": [{"name": "speed\u{202e}", "color": "1d76db"}, {"name": "x", "color": "red;}"}]},
        "latestOpinionatedReviews": {"nodes": [{"author": {"login": "ada"}, "state": "APPROVED"},
            {"author": {"login": "mo"}, "state": "CHANGES_REQUESTED"}]}}),
    );
    let own = row(
        8,
        &json!({"isDraft": true, "mergeable": "UNKNOWN", "statusCheckRollup": {"state": "EXPECTED"}}),
    );
    let gone = row(
        9,
        &json!({"author": null, "reviewDecision": "APPROVED", "statusCheckRollup": {"state": "SUCCESS"}}),
    );
    fake.answers(0, &json!({"data": {
        "viewer": {"login": "mo"},
        "repository": {"pullRequests": {"pageInfo": {"hasNextPage": true}, "nodes": [gone, waiting, own, null]}},
        "waiting": {"nodes": [waiting]}, "own": {"nodes": [own]}}}));

    let list = fake.gh().pull_requests(&shop()).await.unwrap();

    let list = to_value(list).unwrap();
    assert_eq!(
        list["waiting"],
        json!([{"number": 7, "title": "Ask ecno <b>", "author": "lena", "updatedAt": "2026-12-01T08:00:00Z",
            "state": "open", "isDraft": false, "from": "lena:faster", "into": "main",
            "labels": [{"name": "speed", "color": "1d76db"}, {"name": "x", "color": null}], "approvedBy": ["ada"],
            "hasConflicts": true, "decision": "changesRequested", "checks": "failed"}])
    );
    assert_eq!(list["own"][0]["number"], 8);
    assert_eq!(list["own"][0]["checks"], "running");
    assert_eq!(list["others"].as_array().unwrap().len(), 1);
    assert_eq!(list["others"][0]["author"], "ghost");
    assert_eq!(
        (&list["viewer"], &list["isCut"]),
        (&json!("mo"), &json!(true))
    );

    assert_eq!(
        fake.read("args0"),
        "api\n--hostname\ngithub.com\n--method\nPOST\n--input\n-\ngraphql\n"
    );
    let asked: Value = serde_json::from_str(&fake.read("input0")).unwrap();
    assert!(!asked["query"].as_str().unwrap().contains("mutation"));
    assert_eq!(
        asked["variables"],
        json!({"owner": "acme", "name": "shop",
            "waiting": "repo:acme/shop is:pr is:open review-requested:@me",
            "own": "repo:acme/shop is:pr is:open author:@me"})
    );
    let env = fake.read("env0");
    for line in [
        "GH_PROMPT_DISABLED=1",
        "GH_NO_UPDATE_NOTIFIER=1",
        "GH_TELEMETRY=false",
    ] {
        assert!(env.lines().any(|own| own == line), "{line}");
    }
    assert!(!env.contains("GH_HOST"));
}

#[tokio::test]
async fn should_say_what_linked_pull_requests_come_to_also_once_they_are_merged() {
    let fake = Fake::new();
    fake.answers(0, &json!({
        "data": {"repository": {"n7": row(7, &json!({"state": "MERGED"})), "n8": row(8, &json!({})), "n9": null}},
        "errors": [{"type": "NOT_FOUND", "message": "Could not resolve to a PullRequest with the number of 9."}]}));

    let gh = fake.gh();
    let found = gh.pull_requests_by_number(&shop(), &[8, 7, 9, 7]).await;

    let found = to_value(found.unwrap()).unwrap();
    assert_eq!(found.as_array().unwrap().len(), 2);
    assert_eq!(
        (&found[0]["number"], &found[0]["state"]),
        (&json!(7), &json!("merged"))
    );
    assert_eq!(found[1]["state"], "open");
    let asked: Value = serde_json::from_str(&fake.read("input0")).unwrap();
    assert_eq!(asked["variables"], json!({"owner": "acme", "name": "shop"}));
    let query = asked["query"].as_str().unwrap();
    assert!(query.starts_with("query "));
    assert_eq!(query.matches("pullRequest(number: ").count(), 3);

    let nothing = gh.pull_requests_by_number(&shop(), &[]).await;
    assert_eq!(nothing, Ok(vec![]));
    assert_eq!(fake.read("count"), "1\n", "nothing is asked for nothing");
}

fn whole() -> Value {
    let said = |login: &str, at: &str, text: &str| json!({"author": {"login": login}, "viewerDidAuthor": login == "mo", "createdAt": at, "body": text, "isMinimized": false, "state": "SUBMITTED"});
    let all = |nodes: Value| json!({"pageInfo": {"hasPreviousPage": false}, "nodes": nodes});
    let hidden = json!({"author": null, "viewerDidAuthor": false, "createdAt": "2026-12-01T09:00:00Z", "body": "Buy", "isMinimized": true});
    let draft = json!({"author": {"login": "mo"}, "viewerDidAuthor": true, "createdAt": "2026-12-01T09:00:00Z", "body": "Not sent",
        "isMinimized": false, "state": "PENDING"});
    let threads = json!([
            {"path": "src/pay.ts", "line": null, "startLine": null, "originalLine": 12, "originalStartLine": 11,
             "diffSide": "LEFT", "isResolved": true, "isOutdated": true,
             "about": {"nodes": [{"fullDatabaseId": "3000000001", "diffHunk": "@@ -10,3 +10,2 @@\n a();\n-b();\n-c();"}]},
             "comments": {"pageInfo": {"hasNextPage": false}, "nodes": [
                said("mo", "2026-12-02T08:00:00Z", "Twice?"), said("lena", "2026-12-02T09:00:00Z", "Once")]}},
            {"path": "src/pay.ts", "line": 1, "startLine": null, "originalLine": 1, "originalStartLine": null,
             "diffSide": "RIGHT", "isResolved": false, "isOutdated": false, "about": {"nodes": []},
             "comments": {"pageInfo": {"hasNextPage": false}, "nodes": [draft]}}]);
    json!({
        "number": 7, "title": "Ask once", "author": {"login": "lena"}, "viewerDidAuthor": false,
        "createdAt": "2026-12-01T08:00:00Z", "state": "OPEN", "isDraft": false, "body": "Why: <b>it is slow</b>",
        "isCrossRepository": true, "headRepositoryOwner": {"login": "lena"}, "headRefName": "faster",
        "headRefOid": HEAD, "labels": null, "latestOpinionatedReviews": null, "baseRefName": "main", "baseRefOid": BASE, "mergeable": "UNKNOWN",
        "reviewDecision": "REVIEW_REQUIRED", "additions": 12, "deletions": 3, "changedFiles": 2,
        "statusCheckRollup": {"contexts": all(json!([
            {"__typename": "CheckRun", "name": "Linux", "status": "COMPLETED", "conclusion": "SUCCESS",
             "checkSuite": {"workflowRun": {"workflow": {"name": "Check"}}}},
            {"__typename": "CheckRun", "name": "Mac", "status": "IN_PROGRESS", "conclusion": null,
             "checkSuite": {"workflowRun": null}},
            {"__typename": "CheckRun", "name": "Docs", "status": "COMPLETED", "conclusion": "SKIPPED", "checkSuite": null},
            {"__typename": "StatusContext", "context": "deploy", "state": "ERROR"}]))},
        "commits": all(json!([{"commit": {"oid": HEAD, "messageHeadline": "Ask once",
            "authoredDate": "2026-12-01T07:00:00Z", "author": {"name": "Lena"}}}])),
        "comments": all(json!([said("mo", "2026-12-03T08:00:00Z", "Thanks"), hidden])),
        "reviews": all(json!([
            {"author": {"login": "mo"}, "viewerDidAuthor": true, "submittedAt": "2026-12-02T08:00:00Z", "state": "COMMENTED", "body": ""},
            {"author": {"login": "ada"}, "viewerDidAuthor": false, "submittedAt": "2026-12-04T08:00:00Z", "state": "APPROVED", "body": ""}])),
        "reviewThreads": all(threads),
    })
}

#[tokio::test]
async fn should_read_a_pull_request_with_what_was_said_in_its_order() {
    let fake = Fake::new();
    fake.answers(
        0,
        &json!({"data": {"repository": {"pullRequest": whole()}}}),
    );

    let read = fake.gh().pull_request(&shop(), 7).await.unwrap();

    let read = to_value(read).unwrap();
    assert_eq!(
        (&read["from"], &read["into"]),
        (&json!("lena:faster"), &json!("main"))
    );
    assert_eq!(read["hasConflicts"], Value::Null);
    assert_eq!(read["state"], "open");
    assert_eq!(
        read["checks"],
        json!([{"name": "Check / Linux", "state": "passed"}, {"name": "Mac", "state": "running"},
            {"name": "Docs", "state": "skipped"}, {"name": "deploy", "state": "failed"}])
    );
    let remarks = read["remarks"].as_array().unwrap();
    let kinds: Vec<_> = remarks.iter().map(|remark| &remark["kind"]).collect();
    assert_eq!(kinds, ["onFile", "comment", "approved"]);
    assert_eq!(remarks[0]["path"], "src/pay.ts");
    assert_eq!(remarks[0]["answersTo"], 3_000_000_001_u64);
    assert_eq!(remarks[1]["answersTo"], Value::Null);
    assert_eq!(
        (&remarks[0]["from"], &remarks[0]["line"]),
        (&json!(11), &json!(12))
    );
    assert_eq!(remarks[0]["code"], json!(["b();", "c();"]));
    assert_eq!(remarks[0]["isOwn"], true);
    assert_eq!(remarks[0]["replies"][0]["isOwn"], false);
    assert_eq!(remarks[0]["side"], "before");
    assert_eq!(remarks[0]["replies"][0]["text"], "Once");
    assert!(!read.to_string().contains("Not sent"), "nobody has sent it");
    assert_eq!(read["isCut"], false);

    fake.answers(1, &json!({"data": {"repository": {"pullRequest": null}},
        "errors": [{"type": "NOT_FOUND", "message": "Could not resolve to a PullRequest with the number of 8."}]}));
    fake.fails(
        1,
        1,
        "gh: Could not resolve to a PullRequest with the number of 8.\n",
    );
    let missing = fake.gh().pull_request(&shop(), 8).await;
    assert_eq!(missing, Err(GitHubError::NoPullRequest));
}

#[tokio::test]
async fn should_compare_the_files_with_where_the_branch_parted() {
    let fake = Fake::new();
    fake.answers(0, &json!({"sha": PARTED}));
    let many: Vec<_> = (0..99)
        .map(|number| json!({"filename": format!("src/{number}.ts"), "status": "added", "previous_filename": null,
            "additions": 1, "deletions": 0, "hunks": []}))
        .chain([json!({"filename": "src/pay.ts", "status": "renamed", "previous_filename": "src/old.ts",
            "additions": 1, "deletions": 1, "hunks": [[17, 7, 17, 6]]})])
        .collect();
    fake.answers(1, &json!(many));
    fake.answers(
        2,
        &json!([{"filename": "gone.ts", "status": "removed", "previous_filename": null,
        "additions": 0, "deletions": 4, "hunks": []}]),
    );

    let files = (fake.gh())
        .files(&shop(), 7, &commit(BASE), &commit(HEAD))
        .await
        .unwrap();

    let files = to_value(files).unwrap();
    assert_eq!(
        (&files["base"], &files["isCut"]),
        (&json!(PARTED), &json!(false))
    );
    let listed = files["files"].as_array().unwrap();
    assert_eq!(listed.len(), 101);
    assert_eq!(
        listed[99],
        json!({"path": "src/pay.ts", "pathBefore": "src/old.ts", "kind": "modified", "additions": 1, "deletions": 1,
            "hunks": [{"before": 17, "beforeCount": 7, "after": 17, "afterCount": 6}]})
    );
    assert_eq!(listed[100]["kind"], "removed");
    assert!(fake.read("args0").ends_with(&format!(
        "repos/acme/shop/compare/{BASE}...{HEAD}?per_page=1&page=2\n"
    )));
    assert!(fake.read("args2").contains("GET\n"));
}

#[tokio::test]
async fn should_read_a_file_before_and_after() {
    let fake = Fake::new();
    let (before, after) = (
        Way::parse("src/old.ts").unwrap(),
        Way::parse("src/pay.ts").unwrap(),
    );
    let read = async |number: usize, file: Value| {
        fake.answers(
            number,
            &json!({"data": {"repository": {"before": null, "after": file}}}),
        );
        let (base, head) = (commit(BASE), commit(HEAD));
        let sides = ((&base, &before), (&head, &after));
        fake.gh().file(&shop(), sides.0, sides.1).await
    };

    let both = read(
        0,
        json!({"text": "\u{feff}one\r\ntwo\r\n", "byteSize": 13, "isTruncated": false}),
    )
    .await;
    let both = both.unwrap();
    assert_eq!(
        (both.before, both.after.as_deref()),
        (None, Some("one\ntwo\n"))
    );
    let asked: Value = serde_json::from_str(&fake.read("input0")).unwrap();
    assert_eq!(asked["variables"]["before"], format!("{BASE}:src/old.ts"));
    assert_eq!(asked["variables"]["after"], format!("{HEAD}:src/pay.ts"));

    let large = read(
        1,
        json!({"text": "x", "byteSize": 9_000_000, "isTruncated": true}),
    )
    .await;
    assert_eq!(large, Err(CodeError::TooLarge.into()));
    let image = read(
        2,
        json!({"text": null, "byteSize": 9, "isTruncated": false}),
    )
    .await;
    assert_eq!(image, Err(CodeError::NoText.into()));
    // Another repository in this one is no file.
    assert_eq!(read(3, json!({})).await.unwrap().after, None);
}

#[tokio::test]
async fn should_say_what_stands_in_the_way() {
    let part = |kind: &str, message: &str| {
        json!({"data": {"viewer": {"login": "mo"}, "repository": null, "waiting": null, "own": null},
            "errors": [{"type": kind, "message": message, "path": ["repository"]}]})
    };
    let cases = [
        (
            Value::Null,
            4,
            "To get started with GitHub CLI, please run:  gh auth login",
            GitHubError::NotSignedIn,
        ),
        (
            json!({"message": "Bad credentials", "status": "401"}),
            1,
            "gh: Bad credentials (HTTP 401)",
            GitHubError::NotSignedIn,
        ),
        (
            Value::Null,
            1,
            "error connecting to api.github.com\ncheck your internet connection",
            GitHubError::Unreachable,
        ),
        (
            part(
                "NOT_FOUND",
                "Could not resolve to a Repository with the name 'acme/shop'.",
            ),
            1,
            "gh: Could not",
            GitHubError::NotShown,
        ),
        (
            part(
                "FORBIDDEN",
                "Resource protected by organization SAML enforcement. You must grant",
            ),
            1,
            "gh: Resource",
            GitHubError::SingleSignOn,
        ),
        (
            part(
                "INSUFFICIENT_SCOPES",
                "Your token has not been granted the required scopes",
            ),
            1,
            "gh: Your token",
            GitHubError::NoScope,
        ),
        (
            part("RATE_LIMITED", "API rate limit exceeded"),
            1,
            "gh: API",
            GitHubError::TooOften,
        ),
        (
            json!("<html>"),
            1,
            "\u{1b}[31munknown\u{1b}[0m",
            GitHubError::Refused("unknown".into()),
        ),
        (
            json!({"data": {}}),
            0,
            "",
            GitHubError::Refused(String::new()),
        ),
    ];
    for (answer, code, error, expected) in cases {
        let fake = Fake::new();
        fake.answers(0, &answer);
        fake.fails(0, code, error);

        let refusal = fake.gh().pull_requests(&shop()).await.unwrap_err();

        assert_eq!(refusal, expected, "{error}");
    }
    let nowhere = GitHub::with("/nowhere/gh".into());
    let refusal = nowhere.pull_requests(&shop()).await.unwrap_err();
    assert_eq!(refusal, GitHubError::NoGh);
}

#[tokio::test]
async fn should_take_a_part_of_an_answer_when_the_key_may_not_see_the_rest() {
    let fake = Fake::new();
    let mut without_checks = whole();
    without_checks["statusCheckRollup"] = Value::Null;
    fake.answers(0, &json!({"data": {"repository": {"pullRequest": without_checks}},
        "errors": [{"type": "FORBIDDEN", "message": "Resource not accessible by personal access token"}]}));
    fake.fails(
        0,
        1,
        "gh: Resource not accessible by personal access token\n",
    );

    let read = fake.gh().pull_request(&shop(), 7).await.unwrap();

    assert_eq!(read.checks, vec![]);
}

fn id(last: usize) -> Id {
    Id::parse(&format!("0193b5e2-7c4a-7d3e-9f21-{last:012x}")).unwrap()
}

fn review() -> ReviewAt {
    ReviewAt {
        workspace: id(1),
        project: id(2),
        codebase: id(3),
        repository: shop(),
        number: 7,
    }
}

fn spot(commit: &str, side: &str, from: u32, to: u32) -> ReviewSpot {
    let spot =
        json!({"commit": commit, "path": "src/pay.ts", "side": side, "from": from, "to": to});
    serde_json::from_value(spot).unwrap()
}

/// Records with a codebase, whose folder nobody reads.
async fn records() -> (TempDir, Records) {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    let name = Line::parse("Acme").unwrap();
    (records.create_workspace(id(1), name, None).await).unwrap();
    let details =
        serde_json::from_value(json!({"name": "Checkout", "description": "", "instructions": ""}))
            .unwrap();
    (records
        .create_project(id(1), id(2), details, Colour::Blue, None)
        .await)
        .unwrap();
    let place = FolderOnMac::choose(folder.path(), "/nowhere".as_ref(), &[]).unwrap();
    (records.link_codebase(id(1), id(2), id(3), place).await).unwrap();
    (folder, records)
}

async fn comment(records: &Records, number: usize, spot: ReviewSpot) {
    let text = serde_json::from_value(json!(format!("Comment {number}"))).unwrap();
    let added = records.add_review_comment(review(), id(number), spot, text);
    added.await.unwrap();
}

async fn summarize(records: &Records, text: &str) {
    let revision = records.read_review(review()).await.unwrap().revision;
    let text = serde_json::from_value(json!(text)).unwrap();
    let written = records.write_summary(review(), revision, text);
    written.await.unwrap();
}

#[tokio::test]
async fn should_keep_a_review_until_it_is_sent_and_nothing_of_it_after_that() {
    let (folder, records) = records().await;
    let nothing = records.read_review(review()).await.unwrap();
    assert_eq!((nothing.revision, nothing.comments.len()), (0, 0));
    comment(&records, 11, spot(HEAD, "after", 3, 5)).await;
    comment(&records, 11, spot(HEAD, "after", 9, 9)).await;
    let text = |text: &str| serde_json::from_value(json!(text)).unwrap();

    let change = |revision| records.change_review_comment(review(), id(11), revision, text("Why?"));
    let changed = change(1).await.unwrap();
    assert_eq!(changed.comments[0].spot, spot(HEAD, "after", 3, 5));
    assert_eq!(changed.comments[0].text.as_str(), "Why?");
    assert_eq!(change(1).await, Err(RecordError::ReviewCommentChanged));
    let late = records.delete_review_comment(review(), id(11), 1).await;
    assert_eq!(late, Err(RecordError::ReviewCommentChanged));
    let left = records.delete_review_comment(review(), id(11), 2).await;
    assert_eq!(left.unwrap().comments, []);

    let summary = serde_json::from_value(json!("secret_summary")).unwrap();
    let written = records.write_summary(review(), 1, summary).await.unwrap();
    assert_eq!(
        (written.summary.as_str(), written.revision),
        ("secret_summary", 2)
    );
    let late = records.write_summary(review(), 1, serde_json::from_value(json!("")).unwrap());
    assert_eq!(late.await, Err(RecordError::ReviewChanged));

    let elsewhere = ReviewAt {
        number: 8,
        ..review()
    };
    let other = records.read_review(elsewhere.clone()).await.unwrap();
    assert_eq!(other.summary.as_str(), "", "it is of another pull request");
    let taken = records.add_review_comment(
        elsewhere.clone(),
        id(12),
        spot(HEAD, "after", 1, 1),
        text("One"),
    );
    taken.await.unwrap();
    let twice =
        records.add_review_comment(review(), id(12), spot(HEAD, "after", 1, 1), text("One"));
    assert_eq!(twice.await, Err(RecordError::ReviewCommentNotFound));

    (records.unlink_codebase(id(1), id(2), id(3)).await).unwrap();
    let gone = records.read_review(review()).await;
    assert_eq!(gone, Err(RecordError::CodebaseNotFound));
    let place = FolderOnMac::choose(folder.path(), "/nowhere".as_ref(), &[]).unwrap();
    (records.link_codebase(id(1), id(2), id(3), place).await).unwrap();
    assert_eq!(records.read_review(elsewhere).await.unwrap().comments, []);
    drop(records);
    let database = fs::read(folder.path().join("strander.db")).unwrap();
    let secret = b"secret_summary";
    assert!(!database.windows(secret.len()).any(|some| some == secret));
}

#[tokio::test]
async fn should_delete_a_project_with_the_reviews_of_its_codebases() {
    let (_folder, records) = records().await;
    comment(&records, 11, spot(HEAD, "after", 1, 1)).await;

    records.delete_project(id(1), id(2), 1).await.unwrap();

    assert_eq!(records.list_projects(id(1)).await, Ok(vec![]));
}

#[tokio::test]
async fn should_hold_only_so_many_comments() {
    let (_folder, records) = records().await;
    for number in 0..MOST_REVIEW_COMMENTS {
        comment(&records, 100 + number, spot(HEAD, "after", 1, 1)).await;
    }

    let text = serde_json::from_value(json!("One more")).unwrap();
    let more = records.add_review_comment(review(), id(99), spot(HEAD, "after", 1, 1), text);

    assert_eq!(more.await, Err(RecordError::TooManyReviewComments));
}

#[tokio::test]
async fn should_send_a_review_as_one_and_forget_it_here() {
    let (_folder, records) = records().await;
    let fake = Fake::new();
    comment(&records, 11, spot(HEAD, "after", 3, 3)).await;
    comment(&records, 12, spot(HEAD, "before", 4, 6)).await;
    summarize(&records, "Twice?").await;

    let (gh, head) = (fake.gh(), commit(HEAD));
    let left = send_review(&gh, &records, review(), &head, Verdict::RequestChanges).await;

    assert_eq!(left.unwrap().comments, []);
    assert_eq!(
        fake.read("args0"),
        "api\n--hostname\ngithub.com\n--method\nPOST\n--input\n-\nrepos/acme/shop/pulls/7/reviews\n"
    );
    let sent: Value = serde_json::from_str(&fake.read("input0")).unwrap();
    assert_eq!(
        sent,
        json!({"commit_id": HEAD, "event": "REQUEST_CHANGES", "body": "Twice?", "comments": [
            {"path": "src/pay.ts", "side": "RIGHT", "line": 3, "body": "Comment 11"},
            {"path": "src/pay.ts", "side": "LEFT", "start_line": 4, "start_side": "LEFT", "line": 6, "body": "Comment 12"}]})
    );
    assert_eq!(fake.read("count"), "1\n");
    let kept = records.read_review(review()).await.unwrap();
    assert_eq!((kept.summary.as_str(), kept.comments.len()), ("", 0));
}

#[tokio::test]
async fn should_keep_what_was_changed_while_a_review_was_on_its_way() {
    let (_folder, records) = records().await;
    for number in [11, 12] {
        comment(&records, number, spot(HEAD, "after", 3, 3)).await;
    }
    summarize(&records, "Twice?").await;
    let sent = records.read_review(review()).await.unwrap();
    let text = serde_json::from_value(json!("Why?")).unwrap();
    let changed = records.change_review_comment(review(), id(12), 1, text);
    changed.await.unwrap();
    summarize(&records, "Three times?").await;
    let revisions = vec![(id(11), 1), (id(12), 1)];

    let left = records.review_sent(review(), revisions, Some(sent.revision));
    let left = left.await.unwrap();

    assert_eq!(left.summary.as_str(), "Three times?");
    let [stays] = &left.comments[..] else {
        panic!("one was changed")
    };
    assert_eq!((stays.id, stays.text.as_str()), (id(12), "Why?"));
    let rest = records.review_sent(review(), vec![(id(12), 2)], Some(left.revision));
    let rest = rest.await.unwrap();
    assert_eq!((rest.revision, rest.comments), (0, vec![]));
}

#[tokio::test]
async fn should_send_what_is_about_an_older_commit_by_itself_and_first() {
    let (_folder, records) = records().await;
    let fake = Fake::new();
    comment(&records, 11, spot(BASE, "after", 3, 3)).await;
    comment(&records, 12, spot(HEAD, "after", 4, 4)).await;
    fake.answers(
        1,
        &json!({"errors": ["User can only have one pending review per pull request"]}),
    );
    fake.fails(1, 1, "gh: Unprocessable Entity (HTTP 422)");
    let send = || send_review_of_head(&fake, &records, Verdict::Approve);

    assert_eq!(send().await, Err(SendError::AnotherPending));

    let kept = records.read_review(review()).await.unwrap();
    let kept: Vec<_> = kept.comments.iter().map(|comment| comment.id).collect();
    assert_eq!(kept, [id(12)], "the first one is on GitHub already");
    send().await.unwrap();
    let sent = |number: usize| -> Value {
        serde_json::from_str(&fake.read(&format!("input{number}"))).unwrap()
    };
    assert_eq!(
        (&sent(0)["commit_id"], &sent(0)["event"]),
        (&json!(BASE), &json!("COMMENT"))
    );
    assert_eq!(
        (&sent(2)["commit_id"], &sent(2)["event"]),
        (&json!(HEAD), &json!("APPROVE"))
    );

    comment(&records, 13, spot(BASE, "after", 3, 3)).await;
    send_review_of_head(&fake, &records, Verdict::Comment)
        .await
        .unwrap();
    assert_eq!(
        fake.read("count"),
        "4\n",
        "there was nothing to say of the last commit"
    );
}

async fn send_review_of_head(
    fake: &Fake,
    records: &Records,
    verdict: Verdict,
) -> Result<(), SendError> {
    let sent = send_review(&fake.gh(), records, review(), &commit(HEAD), verdict).await;
    sent.map(|_| ())
}

#[tokio::test]
async fn should_send_an_answer_once_and_to_its_comment_alone() {
    let fake = Fake::new();
    let text = serde_json::from_value(json!("Yes, twice.")).unwrap();
    let gh = fake.gh();
    let repository = shop();
    let send = || answer(&gh, &repository, 7, 3_000_000_001, &text);

    send().await.unwrap();

    assert_eq!(
        fake.read("args0"),
        "api\n--hostname\ngithub.com\n--method\nPOST\n--input\n-\nrepos/acme/shop/pulls/7/comments/3000000001/replies\n"
    );
    let sent: Value = serde_json::from_str(&fake.read("input0")).unwrap();
    assert_eq!(sent, json!({"body": "Yes, twice."}));
    assert_eq!(fake.read("count"), "1\n");
    let pending = "can only have one pending review per pull request";
    for (number, reason, said, error) in [
        (1, "", "gh: Not Found (HTTP 404)", AnswerError::Gone),
        (
            2,
            pending,
            "gh: Unprocessable Entity (HTTP 422)",
            AnswerError::ReviewPending,
        ),
        (3, "", "gh: Bad Gateway (HTTP 502)", AnswerError::Unsure),
        (
            4,
            "",
            "error connecting to api.github.com",
            AnswerError::GitHub(GitHubError::Unreachable),
        ),
    ] {
        fake.answers(number, &json!({"errors": [reason]}));
        fake.fails(number, 1, said);
        assert_eq!(send().await, Err(error));
    }
    assert_eq!(fake.read("count"), "5\n", "nothing was sent again");
    assert!(serde_json::from_value::<strander_core::records::CommentText>(json!("  ")).is_err());
}

#[tokio::test]
async fn should_send_nothing_that_says_nothing() {
    let (_folder, records) = records().await;
    let fake = Fake::new();

    for verdict in [Verdict::Comment, Verdict::RequestChanges] {
        let sent = send_review_of_head(&fake, &records, verdict).await;
        assert_eq!(sent, Err(SendError::Blank));
    }
    comment(&records, 11, spot(HEAD, "after", 3, 3)).await;
    let sent = send_review_of_head(&fake, &records, Verdict::RequestChanges).await;
    assert_eq!(sent, Err(SendError::Blank), "nobody would know why");
    assert!(!fake.at("count").exists());
}

#[tokio::test]
async fn should_keep_a_review_that_github_did_not_take_and_say_why() {
    let (_folder, records) = records().await;
    comment(&records, 11, spot(HEAD, "after", 3, 3)).await;
    let refused = |reason: &str| json!({"message": "Unprocessable Entity", "errors": [reason]});
    let http = "gh: Unprocessable Entity (HTTP 422)";
    let cases = [
        (
            refused("Review Can not approve your own pull request"),
            http,
            SendError::OwnPullRequest,
        ),
        (
            refused("Line could not be resolved"),
            http,
            SendError::PlaceGone,
        ),
        (
            refused("The commitOID is not part of the pull request"),
            http,
            SendError::PlaceGone,
        ),
        (
            refused("Something new"),
            http,
            SendError::GitHub(GitHubError::Refused(format!("Something new\n{http}"))),
        ),
        (
            Value::Null,
            "error connecting to api.github.com",
            SendError::GitHub(GitHubError::Unreachable),
        ),
        (
            Value::Null,
            "read tcp: connection reset by peer",
            SendError::Unsure,
        ),
        (json!({}), "gh: Bad Gateway (HTTP 502)", SendError::Unsure),
        (
            json!({"message": "Resource not accessible by personal access token"}),
            "gh: Resource not accessible by personal access token (HTTP 403)",
            SendError::GitHub(GitHubError::NoScope),
        ),
    ];
    for (answer, error, expected) in cases {
        let fake = Fake::new();
        fake.answers(0, &answer);
        fake.fails(0, 1, error);

        let sent = send_review_of_head(&fake, &records, Verdict::Comment).await;

        assert_eq!(sent, Err(expected));
        assert_eq!(
            records.read_review(review()).await.unwrap().comments.len(),
            1
        );
    }
}

#[tokio::test]
async fn should_link_a_ticket_to_a_pull_request_until_one_of_them_goes() {
    let (_folder, records) = records().await;
    let tracker = TrackerAt {
        workspace_id: id(1),
        project_id: id(2),
        id: id(4),
    };
    let details = serde_json::from_value(json!({"name": "Work", "usesSprints": false})).unwrap();
    let key = TrackerKey::parse("PAY").unwrap();
    (records.create_tracker(tracker, key, details).await).unwrap();
    for number in [5, 6] {
        let start = json!({"kind": "task", "title": "Pay", "partOf": null});
        let start = serde_json::from_value(start).unwrap();
        let last = TicketSpot { before_id: None };
        let created = records.create_ticket(tracker, id(number), start, vec![], last);
        created.await.unwrap();
    }
    let link = |ticket, link, to| records.link_pull_request(tracker, id(ticket), id(link), to);

    link(5, 11, review()).await.unwrap();
    let twice = link(5, 12, review()).await.unwrap();
    link(6, 13, review()).await.unwrap();
    let other = ReviewAt {
        number: 8,
        ..review()
    };
    let both = link(5, 14, other.clone()).await.unwrap();

    assert_eq!(twice.summary.pull_requests.len(), 1);
    assert_eq!(
        to_value(&both.summary.pull_requests).unwrap(),
        json!([{"id": id(11), "codebaseId": id(3), "repository": "acme/shop", "number": 7},
            {"id": id(14), "codebaseId": id(3), "repository": "acme/shop", "number": 8}])
    );
    let nowhere = ReviewAt {
        codebase: id(9),
        ..review()
    };
    assert_eq!(
        link(5, 15, nowhere).await,
        Err(RecordError::CodebaseNotFound)
    );
    let of = async |at: ReviewAt| {
        let linked = records.list_tickets_of_pull_request(at).await.unwrap();
        linked.iter().map(|one| one.ticket.id).collect::<Vec<_>>()
    };
    assert_eq!(of(review()).await, [id(5), id(6)]);

    let left = records.unlink_pull_request(tracker, id(5), id(11)).await;
    assert_eq!(left.unwrap().summary.pull_requests.len(), 1);
    assert_eq!(of(review()).await, [id(6)]);
    (records.delete_ticket(tracker, id(6), 1).await).unwrap();
    assert_eq!(of(review()).await, []);

    (records.unlink_codebase(id(1), id(2), id(3)).await).unwrap();
    let ticket = records.read_ticket(tracker, id(5)).await.unwrap();
    assert_eq!(ticket.summary.pull_requests, []);
    (records.delete_project(id(1), id(2), 1).await).unwrap();
}

/// A codebase on a branch of its own that follows the one of its name at `origin`, and a bare repository in the place of GitHub.
struct Work {
    _records: Records,
    folder: TempDir,
    codebase: Codebase,
}

impl Work {
    async fn new() -> Self {
        let (folder, records) = records().await;
        let code = folder.path().join("work");
        fs::create_dir(&code).unwrap();
        let place = FolderOnMac::choose(&code, "/nowhere".as_ref(), &[]).unwrap();
        (records.link_codebase(id(1), id(2), id(50), place).await).unwrap();
        let work = |args: &[&str]| git(&code, args);
        work(&["init", "-q", "-b", "main"]);
        work(&["commit", "-q", "--allow-empty", "-m", "Begin"]);
        git(folder.path(), &["init", "-q", "--bare", "remote"]);
        work(&[
            "remote",
            "add",
            "origin",
            "https://github.com/acme/shop.git",
        ]);
        let bare = folder.path().join("remote");
        // What goes to GitHub goes there, and its address stays what a person sees.
        let instead = format!("url.{}.pushInsteadOf", bare.display());
        work(&["config", &instead, "https://github.com/acme/shop.git"]);
        work(&["switch", "-q", "-c", "faster/a#b"]);
        work(&["commit", "-q", "--allow-empty", "-m", "Ask once"]);
        let allowed = records.allow_pull_requests(id(1), id(2), id(50), Some(shop()));
        let codebase = allowed.await.unwrap();
        Self {
            _records: records,
            folder,
            codebase,
        }
    }

    fn git(&self, args: &[&str]) {
        git(&self.folder.path().join("work"), args);
    }

    async fn start(&self, fake: &Fake, into: Option<&str>) -> Value {
        let into = into.map(branch);
        let start = start(&fake.gh(), &self.codebase, into.as_ref()).await;
        to_value(start.unwrap()).unwrap()
    }
}

fn git(folder: &std::path::Path, args: &[&str]) {
    let who = [
        "-c",
        "user.name=Mo",
        "-c",
        "user.email=mo@acme.example",
        "-c",
        "commit.gpgSign=false",
    ];
    let done = std::process::Command::new("git")
        .args(who)
        .args(args)
        .current_dir(folder)
        .status();
    assert!(done.unwrap().success(), "{args:?}");
}

fn branch(name: &str) -> BranchName {
    serde_json::from_value(json!(name)).unwrap()
}

/// What GitHub says of the commits of a branch that another one has not, by what each says and whether it is a merge.
fn compared(commits: &[(&str, bool)]) -> Value {
    let all: Vec<_> = (commits.iter())
        .map(|(message, is_merge)| json!({"sha": BASE, "message": message, "is_merge": is_merge}))
        .collect();
    json!({"count": all.len(), "base": BASE, "commits": all, "files": [{
        "filename": "x", "status": "added", "previous_filename": null, "additions": 2, "deletions": 0,
        "hunks": [[0, 0, 1, 2]],
    }]})
}

#[tokio::test]
async fn should_say_what_stands_before_a_pull_request_and_then_what_it_would_say() {
    let work = Work::new().await;
    let faster = "faster/a#b";

    let fake = Fake::new();
    fake.answers(0, &json!({"name": "main"}));
    fake.answers(1, &json!([]));
    let first = work.start(&fake, None).await;
    assert_eq!(
        first,
        json!({"is": "notPushed", "branch": faster, "commits": 2})
    );

    work.git(&["push", "-q", "--set-upstream", "origin", "HEAD"]);
    fs::write(work.folder.path().join("work/x"), "").unwrap();
    let template = work.folder.path().join("work/.github");
    fs::create_dir(&template).unwrap();
    fs::write(
        template.join("pull_request_template.md"),
        "## Checked\r\n<!-- how? -->\r\n",
    )
    .unwrap();
    let fake = Fake::new();
    fake.answers(0, &json!({"name": "main"}));
    fake.answers(1, &json!([]));
    fake.answers(2, &json!({"sha": HEAD}));
    fake.answers(
        3,
        &compared(&[
            ("Ask once\n\nWhy", false),
            ("Test it", false),
            ("Merge main", true),
        ]),
    );
    let ready = work.start(&fake, None).await;
    let text = ready["text"].as_str().unwrap().replace('\r', "");
    assert_eq!(text, "- Ask once\n- Test it\n\n## Checked\n<!-- how? -->");
    assert_eq!(
        (
            &ready["is"],
            &ready["into"],
            &ready["title"],
            &ready["commitCount"]
        ),
        (
            &json!("ready"),
            &json!("main"),
            &json!("Ask once"),
            &json!(3)
        )
    );
    assert_eq!(
        ready["commits"][2],
        json!({"id": BASE, "subject": "Merge main"})
    );
    assert_eq!(
        (&ready["head"], &ready["changes"]),
        (
            &json!(HEAD),
            &json!({"base": BASE, "isCut": false, "files": [{
                "path": "x", "pathBefore": null, "kind": "added", "additions": 2, "deletions": 0,
                "hunks": [{"before": 0, "beforeCount": 0, "after": 1, "afterCount": 2}],
            }]})
        )
    );
    let asked = |number: usize| {
        let args = fake.read(&format!("args{number}"));
        assert!(args.contains("--method\nGET\n"), "{args}");
        args.lines().last().unwrap().to_owned()
    };
    assert_eq!(asked(0), "repos/acme/shop");
    assert_eq!(
        asked(1),
        "repos/acme/shop/pulls?state=open&per_page=1&head=acme%3Afaster/a%23b"
    );
    assert_eq!(asked(2), "repos/acme/shop/git/ref/heads/faster/a%23b");
    assert_eq!(
        asked(3),
        "repos/acme/shop/compare/main...faster/a%23b?per_page=100"
    );

    // Into a branch that the person chose, which is not looked up.
    let fake = Fake::new();
    fake.answers(0, &json!([]));
    fake.answers(1, &json!({"sha": HEAD}));
    fake.answers(2, &compared(&[]));
    assert_eq!(
        work.start(&fake, Some("next")).await,
        json!({"is": "nothingNew", "branch": faster, "into": "next"})
    );
    let itself = work.start(&Fake::new(), Some(faster)).await;
    assert_eq!(itself["is"], "intoItself");

    let fake = Fake::new();
    fake.answers(0, &json!({"name": "main"}));
    fake.answers(1, &json!([{"number": 12}]));
    let open = work.start(&fake, None).await;
    assert_eq!(open, json!({"is": "open", "number": 12}));

    // GitHub has it no more.
    let fake = Fake::new();
    fake.answers(0, &json!([]));
    fake.fails(1, 1, "gh: Not Found (HTTP 404)");
    let gone = work.start(&fake, Some("main")).await;
    assert_eq!(gone["is"], "notPushed");
    // There is one more commit here.
    work.git(&["commit", "-q", "--allow-empty", "-m", "More"]);
    let fake = Fake::new();
    fake.answers(0, &json!([]));
    assert_eq!(work.start(&fake, Some("main")).await["is"], "notPushed");

    work.git(&["switch", "-q", "--detach"]);
    let none = work.start(&Fake::new(), None).await;
    assert_eq!(none, json!({"is": "noBranch"}));
}

#[tokio::test]
async fn should_look_for_the_branch_of_a_fork_there() {
    let work = Work::new().await;
    let fork = "https://github.com/mo/shop-fork.git";
    work.git(&["remote", "rename", "origin", "upstream"]);
    work.git(&["remote", "add", "origin", fork]);
    let bare = work.folder.path().join("remote");
    let instead = format!("url.{}.pushInsteadOf", bare.display());
    work.git(&["config", "--add", &instead, fork]);
    work.git(&["push", "-q", "--set-upstream", "origin", "HEAD:main"]);
    let fake = Fake::new();
    fake.answers(0, &json!({"name": "main"}));
    fake.answers(1, &json!([]));
    fake.answers(2, &json!({"sha": HEAD}));
    fake.answers(3, &compared(&[("Ask once", false)]));
    fake.answers(4, &json!({"number": 13}));

    // The main branch of a fork is another one than that of the repository.
    assert_eq!(work.start(&fake, None).await["is"], "ready");

    let compared = fake.read("args3");
    assert!(
        compared.contains("repos/acme/shop/compare/main...mo%3Ashop-fork%3Amain?"),
        "{compared}"
    );
    let new = to_create("faster/a#b");
    let made = create(&fake.gh(), &work.codebase, &new).await;
    assert_eq!(made, Ok(13));
    let sent: Value = serde_json::from_str(&fake.read("input4")).unwrap();
    assert_eq!(
        (&sent["head"], &sent["base"]),
        (&json!("mo:main"), &json!("main"))
    );

    // Another remote is asked nothing.
    work.git(&[
        "remote",
        "set-url",
        "origin",
        "https://gitlab.com/mo/shop.git",
    ]);
    let elsewhere = work.start(&Fake::new(), None).await;
    assert_eq!(elsewhere["is"], "elsewhere");
}

fn to_create(branch: &str) -> NewPullRequest {
    serde_json::from_value(
        json!({"branch": branch, "into": "main", "title": "Ask once", "text": "Why",
        "isDraft": true}),
    )
    .unwrap()
}

#[tokio::test]
async fn should_create_a_pull_request_once_and_say_why_when_it_is_not() {
    let work = Work::new().await;
    work.git(&["push", "-q", "--set-upstream", "origin", "HEAD"]);
    let new = to_create("faster/a#b");
    let fake = Fake::new();
    fake.answers(0, &json!({"number": 12}));

    let made = create(&fake.gh(), &work.codebase, &new).await;

    assert_eq!(made, Ok(12));
    assert_eq!(
        fake.read("args0"),
        "api\n--hostname\ngithub.com\n--method\nPOST\n--input\n-\nrepos/acme/shop/pulls\n"
    );
    let sent: Value = serde_json::from_str(&fake.read("input0")).unwrap();
    assert_eq!(
        sent,
        json!({"title": "Ask once", "body": "Why", "head": "acme:faster/a#b", "base": "main", "draft": true})
    );

    let refusal = |error: Value| json!({"message": "Validation Failed", "errors": [error]});
    let custom = |words: &str| refusal(json!({"code": "custom", "message": words}));
    let failed = "gh: Validation Failed (HTTP 422)";
    for (answer, error, reason) in [
        (
            custom("A pull request already exists for acme:faster."),
            failed,
            CreateError::Taken,
        ),
        (
            custom("No commits between main and faster"),
            failed,
            CreateError::NothingNew,
        ),
        (
            refusal(json!({"resource": "PullRequest", "field": "base", "code": "invalid"})),
            failed,
            CreateError::NoSuchBase,
        ),
        (
            refusal(json!({"resource": "PullRequest", "field": "head", "code": "invalid"})),
            failed,
            CreateError::NotPushed,
        ),
        (
            json!({"message": "Draft pull requests are not supported in this repository."}),
            "gh: Draft pull requests are not supported in this repository. (HTTP 422)",
            CreateError::NoDrafts,
        ),
        (json!(""), "gh: HTTP 502", CreateError::Unsure),
        (
            json!(""),
            "error connecting to api.github.com",
            CreateError::GitHub(GitHubError::Unreachable),
        ),
    ] {
        let fake = Fake::new();
        fake.answers(0, &answer);
        fake.fails(0, 1, error);

        let made = create(&fake.gh(), &work.codebase, &new).await;

        assert_eq!(made, Err(reason));
        assert_eq!(fake.read("count"), "1\n", "nothing is tried twice");
    }

    let fake = Fake::new();
    let other = create(&fake.gh(), &work.codebase, &to_create("slower")).await;
    assert_eq!(other, Err(CreateError::OtherBranch));
    // The remote leads to another repository by now.
    let elsewhere = "https://github.com/acme/other.git";
    work.git(&["remote", "set-url", "origin", elsewhere]);
    let other = create(&fake.gh(), &work.codebase, &new).await;
    assert_eq!(other, Err(CreateError::GitHub(GitHubError::NotAllowed)));
    assert!(!fake.at("count").exists());
}

#[tokio::test]
async fn should_ask_the_servers_of_github_alone_for_an_image() {
    let fake = Fake::new();
    let png = b"\x89PNG\r\n\x1a\n\0\0\0\x0dIHDR\0\0\x02\x58\0\0\x01\x90\0\xff";
    let dropped = "https://github.com/user-attachments/assets/0a1b2c3d-1111-2222-3333-444455556666";
    for number in 0..2 {
        fs::write(fake.at(&format!("answer{number}")), png).unwrap();
    }
    fake.answers(2, &json!({"message": "Moved"}));
    fake.fails(3, 1, "gh: Not Found (HTTP 404)");
    let image = |address: &'static str| {
        let (gh, address) = (fake.gh(), from_value(json!(address)).unwrap());
        async move { gh.image(&shop(), &address).await }
    };

    assert_eq!(image(dropped).await.as_deref(), Ok(&png[..]));
    let own = "https://github.com/acme/shop/raw/main/logo.png";
    assert_eq!(image(own).await.as_deref(), Ok(&png[..]));
    // What is no image, whatever the address says, and what is not there.
    assert_eq!(image(own).await, Err(GitHubError::NoImage));
    assert_eq!(image(own).await, Err(GitHubError::NotShown));
    for other in [
        "https://example.com/logo.png",
        "https://img.shields.io/badge/a-b-green",
        "https://github.com/other/shop/raw/main/logo.png",
        "--input=/etc/passwd",
        "graphql",
    ] {
        assert_eq!(image(other).await, Err(GitHubError::NoImage), "{other}");
    }

    assert_eq!(
        fake.read("args0").lines().collect::<Vec<_>>(),
        [
            "api",
            "--hostname",
            "github.com",
            "--method",
            "GET",
            "--header",
            "Accept: */*",
            dropped
        ]
    );
    let asked = fake.read("args1");
    let expected =
        "Accept: application/vnd.github.raw\nrepos/acme/shop/contents/logo.png?ref=main\n";
    assert!(asked.ends_with(expected), "{asked}");
    assert_eq!(fake.read("count").trim(), "4", "gh was asked for another");
}

#[tokio::test]
async fn should_read_what_a_commit_says_and_changes_since_the_one_before() {
    let fake = Fake::new();
    let file = |name: &str| json!({"filename": name, "status": "modified", "previous_filename": null, "additions": 1, "deletions": 1, "hunks": []});
    let page = |parents: Value, files: &[Value]| json!({"message": "Ask once\n\nIt was slow.", "parents": parents, "files": files});
    let many: Vec<_> = (0..100)
        .map(|number| file(&format!("src/{number}.ts")))
        .collect();
    fake.answers(0, &page(json!([PARTED, BASE]), &many));
    fake.answers(1, &page(json!([PARTED, BASE]), &[file("last.ts")]));

    let read = fake.gh().commit(&shop(), &commit(HEAD)).await.unwrap();

    let read = to_value(read).unwrap();
    assert_eq!(read["message"], "Ask once\n\nIt was slow.");
    assert_eq!(read["isMerge"], true);
    assert_eq!(read["changes"]["base"], PARTED);
    assert_eq!(read["changes"]["files"].as_array().unwrap().len(), 101);
    assert_eq!(read["changes"]["isCut"], false);
    let asked = fake.read("args1");
    assert!(asked.starts_with("api\n--hostname\ngithub.com\n--method\nGET\n"));
    assert!(asked.ends_with(&format!(
        "\nrepos/acme/shop/commits/{HEAD}?per_page=100&page=2\n"
    )));

    fake.answers(2, &page(json!([]), &[file("first.ts")]));
    let first = fake.gh().commit(&shop(), &commit(HEAD)).await.unwrap();
    assert_ne!(first.changes.base, commit(HEAD));
    assert!(!first.is_merge);
}

#[tokio::test]
async fn should_read_which_files_the_person_viewed_also_those_of_the_next_page() {
    let fake = Fake::new();
    let page = |next: Option<&str>, files: Value| {
        json!({"data": {"repository": {"pullRequest": {"files": {
            "pageInfo": {"hasNextPage": next.is_some(), "endCursor": next}, "nodes": files}}}}})
    };
    let file = |path: &str, state: &str| json!({"path": path, "viewerViewedState": state});
    let first = json!([
        file("src/pay.ts", "VIEWED"),
        file("src/cart.ts", "UNVIEWED")
    ]);
    fake.answers(0, &page(Some("abc"), first));
    fake.answers(1, &page(None, json!([file("src/old.ts", "DISMISSED")])));

    let viewed = fake.gh().viewed_files(&shop(), 7).await.unwrap();

    assert_eq!(
        to_value(viewed).unwrap(),
        json!([{"path": "src/pay.ts", "isChanged": false}, {"path": "src/old.ts", "isChanged": true}])
    );
    assert_eq!(fake.read("count"), "2\n");
    for (number, after) in [(0, Value::Null), (1, json!("abc"))] {
        let asked: Value = serde_json::from_str(&fake.read(&format!("input{number}"))).unwrap();
        assert!(asked["query"].as_str().unwrap().starts_with("query "));
        assert_eq!(
            asked["variables"],
            json!({"owner": "acme", "name": "shop", "number": 7, "after": after})
        );
    }
}

#[tokio::test]
async fn should_mark_one_file_as_viewed_and_nothing_else_and_never_try_again() {
    let fake = Fake::new();
    let gh = fake.gh();
    let repository = shop();
    let path = Way::parse("src/pay.ts").unwrap();
    let found = json!({"data": {"repository": {"pullRequest": {"id": "PR_7"}}}});
    let done = json!({"data": {"done": {"pullRequest": {"id": "PR_7"}}}});
    for (first, is_viewed, name) in [
        (0, true, " markFileAsViewed("),
        (2, false, " unmarkFileAsViewed("),
    ] {
        fake.answers(first, &found);
        fake.answers(first + 1, &done);

        mark_viewed(&gh, &repository, 7, &path, is_viewed)
            .await
            .unwrap();

        let looked: Value = serde_json::from_str(&fake.read(&format!("input{first}"))).unwrap();
        assert!(!looked["query"].as_str().unwrap().contains("mutation"));
        assert_eq!(
            looked["variables"],
            json!({"owner": "acme", "name": "shop", "number": 7})
        );
        let sent = fake.read(&format!("input{}", first + 1));
        let sent: Value = serde_json::from_str(&sent).unwrap();
        let query = sent["query"].as_str().unwrap();
        assert!(query.contains(name), "{query}");
        assert_eq!(query.matches("input:").count(), 1);
        assert_eq!(
            sent["variables"],
            json!({"pullRequest": "PR_7", "path": "src/pay.ts"})
        );
    }

    fake.answers(4, &found);
    fake.answers(
        5,
        &json!({"data": {"done": null}, "errors": [{"type": "UNPROCESSABLE", "message": "No"}]}),
    );
    fake.fails(5, 1, "gh: No");
    let refused = mark_viewed(&gh, &repository, 7, &path, true).await;
    assert!(refused.is_err());
    assert_eq!(fake.read("count"), "6\n", "nothing was sent again");
}
