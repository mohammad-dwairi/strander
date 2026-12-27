//! The pull requests of a repository, as a `gh` gives them that only repeats what a test tells it.
#![cfg(unix)]

use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::PathBuf;

use serde_json::{Value, json, to_value};
use strander_core::code::{CodeError, Way};
use strander_core::git::CommitId;
use strander_core::github::{GitHub, GitHubError, GitHubRepository};
use tempfile::TempDir;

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
        fs::write(fake.at("gh"), script).unwrap();
        fs::set_permissions(fake.at("gh"), fs::Permissions::from_mode(0o755)).unwrap();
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
        "updatedAt": "2026-12-01T08:00:00Z", "isDraft": false, "mergeable": "MERGEABLE",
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
        "reviewDecision": "CHANGES_REQUESTED", "statusCheckRollup": {"state": "FAILURE"}}),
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
            "isDraft": false, "hasConflicts": true, "decision": "changesRequested", "checks": "failed"}])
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

fn whole() -> Value {
    let said = |login: &str, at: &str, text: &str| json!({"author": {"login": login}, "createdAt": at, "body": text, "isMinimized": false, "state": "SUBMITTED"});
    let all = |nodes: Value| json!({"pageInfo": {"hasPreviousPage": false}, "nodes": nodes});
    let hidden = json!({"author": null, "createdAt": "2026-12-01T09:00:00Z", "body": "Buy", "isMinimized": true});
    let draft = json!({"author": {"login": "mo"}, "createdAt": "2026-12-01T09:00:00Z", "body": "Not sent",
        "isMinimized": false, "state": "PENDING"});
    json!({
        "number": 7, "title": "Ask once", "author": {"login": "lena"}, "viewerDidAuthor": false,
        "createdAt": "2026-12-01T08:00:00Z", "state": "OPEN", "isDraft": false, "body": "Why: <b>it is slow</b>",
        "isCrossRepository": true, "headRepositoryOwner": {"login": "lena"}, "headRefName": "faster",
        "headRefOid": HEAD, "baseRefName": "main", "baseRefOid": BASE, "mergeable": "UNKNOWN",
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
            {"author": {"login": "mo"}, "submittedAt": "2026-12-02T08:00:00Z", "state": "COMMENTED", "body": ""},
            {"author": {"login": "ada"}, "submittedAt": "2026-12-04T08:00:00Z", "state": "APPROVED", "body": ""}])),
        "reviewThreads": all(json!([
            {"path": "src/pay.ts", "line": null, "originalLine": 12, "isResolved": true, "isOutdated": true,
             "comments": {"pageInfo": {"hasNextPage": false}, "nodes": [
                said("mo", "2026-12-02T08:00:00Z", "Twice?"), said("lena", "2026-12-02T09:00:00Z", "Once")]}},
            {"path": "src/pay.ts", "line": 1, "originalLine": 1, "isResolved": false, "isOutdated": false,
             "comments": {"pageInfo": {"hasNextPage": false}, "nodes": [draft]}}])),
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
    assert_eq!(remarks[0]["line"], 12);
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
            "additions": 1, "deletions": 0}))
        .chain([json!({"filename": "src/pay.ts", "status": "renamed", "previous_filename": "src/old.ts",
            "additions": 1, "deletions": 1})])
        .collect();
    fake.answers(1, &json!(many));
    fake.answers(
        2,
        &json!([{"filename": "gone.ts", "status": "removed", "previous_filename": null,
        "additions": 0, "deletions": 4}]),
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
        json!({"path": "src/pay.ts", "pathBefore": "src/old.ts", "kind": "modified", "additions": 1, "deletions": 1})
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
