//! The questions of a project, kept in a real folder.

use serde_json::{from_value, json};
use strander_core::foundation::values::{Id, Line};
use strander_core::records::{
    ActivityOfPlace, AppName, Colour, Did, GivenAnswer, ProjectQuestion, QuestionDetails,
    RecordError, Records, TakenBack, TicketSpot, TrackerAt, TrackerKey,
};

use crate::support::id;

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;
const OTHER_PROJECT: usize = 0xb2;

fn asks(question: &str, waiting: &[Id]) -> QuestionDetails {
    from_value(
        json!({"question": question, "context": "See the cache.", "labels": ["prices"],
        "answers": [{"answer": "One hour", "means": "Sales show late."}], "waiting": waiting}),
    )
    .unwrap()
}

fn says(answer: &str) -> GivenAnswer {
    from_value(json!({"answer": answer, "why": "Sales begin on the hour."})).unwrap()
}

async fn records() -> (tempfile::TempDir, Records) {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    let name = Line::parse("Acme").unwrap();
    (records.create_workspace(id(WORKSPACE), name, None).await).unwrap();
    for project in [PROJECT, OTHER_PROJECT] {
        let details =
            from_value(json!({"name": "Checkout", "description": "", "instructions": ""})).unwrap();
        (records
            .create_project(id(WORKSPACE), id(project), details, Colour::Blue, None)
            .await)
            .unwrap();
    }
    (folder, records)
}

fn app_of(records: &Records) -> Records {
    records.for_app(AppName::parse("Claude Code").unwrap())
}

async fn ask(records: &Records, number: usize, suggestion: Option<GivenAnswer>) -> ProjectQuestion {
    let details = asks("How long may a price stay?", &[]);
    let asked = records.ask_question(id(WORKSPACE), id(PROJECT), id(number), details, suggestion);
    asked.await.unwrap()
}

async fn list(records: &Records) -> Vec<ProjectQuestion> {
    let all = records.list_questions(id(WORKSPACE), id(PROJECT));
    all.await.unwrap()
}

#[tokio::test]
async fn should_keep_what_was_decided_also_after_it_is_opened_again() {
    let (folder, records) = records().await;
    let (workspace, project) = (id(WORKSPACE), id(PROJECT));
    let first = ask(&records, 1, None).await;
    let second = ask(&records, 2, None).await;
    assert_eq!(ask(&records, 1, Some(says("Another"))).await, first);
    assert_eq!(list(&records).await, [second, first]);

    let decided = records.decide_question(workspace, project, id(1), 1, says("One hour"));
    let decided = decided.await.unwrap();
    assert_eq!(decided.decision.as_ref().unwrap().says, says("One hour"));
    let again = records.decide_question(workspace, project, id(1), 2, says("A day"));
    assert_eq!(again.await, Err(RecordError::QuestionDecided));
    let suggested = records.suggest_answer(workspace, project, id(1), 2, says("A day"));
    assert_eq!(suggested.await, Err(RecordError::QuestionDecided));
    let other = records.change_question(workspace, project, id(1), 2, asks("Another?", &[]));
    assert_eq!(other.await, Err(RecordError::QuestionDecided));
    let mut labelled = decided.details.clone();
    labelled.labels = from_value(json!(["prices", "cache"])).unwrap();
    let labelled = records.change_question(workspace, project, id(1), 2, labelled);
    assert_eq!(labelled.await.unwrap().decision, decided.decision);

    let reopened = records.reopen_question(workspace, project, id(1), 3).await;
    assert_eq!(reopened.as_ref().unwrap().decision, None);
    let late = records.decide_question(workspace, project, id(1), 3, says("A day"));
    assert_eq!(late.await, Err(RecordError::QuestionChanged));
    let decided_again = records.decide_question(workspace, project, id(1), 4, says("A day"));
    let decided_again = decided_again.await.unwrap();
    assert_eq!(decided_again.earlier, [decided.decision.unwrap()]);

    let records = Records::new(folder.path());
    assert_eq!(list(&records).await[1], decided_again);
    let deleted = records.delete_question(workspace, project, id(1), 5);
    deleted.await.unwrap();
    assert_eq!(list(&records).await.len(), 1);
}

#[tokio::test]
async fn should_let_an_app_ask_and_suggest_and_never_decide() {
    let (_folder, records) = records().await;
    let (workspace, project) = (id(WORKSPACE), id(PROJECT));
    let app = app_of(&records);
    let asked = ask(&app, 1, Some(says("One hour"))).await;
    let suggestion = asked.suggestion.unwrap();
    assert_eq!(
        (asked.author_app, suggestion.says),
        (suggestion.app, says("One hour"))
    );

    let refused = Err(RecordError::OnlyPersonDecides);
    let decided = app.decide_question(workspace, project, id(1), 1, says("One hour"));
    assert_eq!(decided.await, refused);
    let deleted = app.delete_question(workspace, project, id(1), 1).await;
    assert_eq!(deleted, Err(RecordError::OnlyPersonDecides));
    let decided = records.decide_question(workspace, project, id(1), 1, says("One hour"));
    decided.await.unwrap();
    assert_eq!(
        app.reopen_question(workspace, project, id(1), 2).await,
        refused
    );

    assert_eq!(list(&records).await[0].revision, 2);
}

#[tokio::test]
async fn should_keep_the_questions_of_a_project_from_every_other_and_delete_them_with_it() {
    let (_folder, records) = records().await;
    let (workspace, other) = (id(WORKSPACE), id(OTHER_PROJECT));
    let question = ask(&records, 1, None).await;
    ask(&records, 2, None).await;

    let read = records.read_question(workspace, id(PROJECT), id(1)).await;
    assert_eq!(read, Ok(question));
    assert_eq!(records.list_questions(workspace, other).await, Ok(vec![]));
    let refused = Err(RecordError::QuestionNotFound);
    let read = records.read_question(workspace, other, id(1)).await;
    assert_eq!(read, refused);
    let details = asks("Another?", &[]);
    let asked = records.ask_question(workspace, other, id(1), details.clone(), None);
    assert_eq!(asked.await, refused);
    let changed = records.change_question(workspace, other, id(1), 1, details);
    assert_eq!(changed.await, refused);
    let decided = records.decide_question(workspace, other, id(1), 1, says("One hour"));
    assert_eq!(decided.await, refused);

    let projects = records.list_projects(workspace).await.unwrap();
    let project = projects.iter().find(|one| one.id == id(PROJECT)).unwrap();
    (records
        .delete_project(workspace, project.id, project.revision)
        .await)
        .unwrap();
    let gone = records.list_questions(workspace, id(PROJECT)).await;
    assert_eq!(gone, Err(RecordError::ProjectNotFound));
}

#[tokio::test]
async fn should_name_the_tickets_of_its_own_project_that_wait_until_they_are_deleted() {
    let (_folder, records) = records().await;
    let workspace = id(WORKSPACE);
    let mut tickets = Vec::new();
    for (project, key, number) in [(PROJECT, "PAY", 11), (OTHER_PROJECT, "WEB", 12)] {
        let at = TrackerAt {
            workspace_id: workspace,
            project_id: id(project),
            id: id(number + 100),
        };
        let about = from_value(json!({"name": "Work", "usesSprints": false})).unwrap();
        let key = TrackerKey::parse(key).unwrap();
        records.create_tracker(at, key, about).await.unwrap();
        let ticket = from_value(json!({"kind": "task", "title": "Cache", "partOf": null})).unwrap();
        let last = TicketSpot { before_id: None };
        let made = records.create_ticket(at, id(number), ticket, vec![], last);
        made.await.unwrap();
        tickets.push((at, id(number)));
    }
    let [(at, own), (_, foreign)] = tickets[..] else {
        panic!("two tickets")
    };

    let project = id(PROJECT);
    let asked = records.ask_question(workspace, project, id(1), asks("Why?", &[foreign]), None);
    assert_eq!(asked.await, Err(RecordError::TicketNotFound));
    let asked = records.ask_question(workspace, project, id(1), asks("Why?", &[own]), None);
    asked.await.unwrap();
    assert_eq!(list(&records).await[0].details.waiting.as_slice(), [own]);

    let revision = records.read_ticket(at, own).await.unwrap().summary.revision;
    records.delete_ticket(at, own, revision).await.unwrap();
    assert!(
        list(&records).await[0]
            .details
            .waiting
            .as_slice()
            .is_empty()
    );
}

#[tokio::test]
async fn should_tell_what_was_done_and_take_back_what_nobody_built_on() {
    let (_folder, records) = records().await;
    let (workspace, project) = (id(WORKSPACE), id(PROJECT));
    let app = app_of(&records);
    ask(&app, 1, None).await;
    let suggested = app.suggest_answer(workspace, project, id(1), 1, says("A day"));
    suggested.await.unwrap();
    let decided = records.decide_question(workspace, project, id(1), 2, says("One hour"));
    decided.await.unwrap();

    let done = records.list_activity(workspace, Some(project), 10);
    let done = done.await.unwrap();
    let did: Vec<_> = done.iter().map(|one| one.did.clone()).collect();
    let answer = "One hour".to_owned();
    assert_eq!(
        did,
        [Did::Decide { answer }, Did::SuggestAnswer, Did::Create]
    );
    assert!(
        matches!(&done[0].place, ActivityOfPlace::Question { title, .. } if title.starts_with("How"))
    );

    for early in &done[1..] {
        let undone = records.undo_change(workspace, early.id).await;
        assert_eq!(undone, Err(RecordError::ChangedSince));
    }
    records.undo_change(workspace, done[0].id).await.unwrap();
    assert_eq!(list(&records).await[0].decision, None);
    app.undo_change(workspace, done[1].id).await.unwrap();
    assert_eq!(list(&records).await[0].suggestion, None);

    let asked = app.ask_question(workspace, project, id(2), asks("Who?", &[]), None);
    asked.await.unwrap();
    let last = records
        .list_activity(workspace, Some(project), 1)
        .await
        .unwrap()[0]
        .id;
    app.undo_change(workspace, last).await.unwrap();
    let last = records.list_activity(workspace, Some(project), 1);
    let what = TakenBack::Question;
    assert_eq!(last.await.unwrap()[0].did, Did::TakeBack { what });
}
