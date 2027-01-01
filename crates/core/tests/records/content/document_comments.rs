//! What the person says about words of a document, and what apps answer, kept in a real folder.

use serde_json::{from_value, json};
use strander_core::records::{
    AnswerChange, CommentText, DocumentComment, RecordError, Records, Words,
};

use super::versions::{AT, WORKSPACE, app, document, write};
use crate::support::id;

fn said(text: &str) -> CommentText {
    from_value(json!(text)).unwrap()
}

fn words() -> Words {
    from_value(json!({ "said": "four seconds", "before": "Paying takes", "after": "today" }))
        .unwrap()
}

async fn comments(records: &Records) -> Vec<DocumentComment> {
    records.list_document_comments(AT()).await.unwrap()
}

async fn has_new_answer(records: &Records) -> bool {
    records.list_items(id(WORKSPACE), None).await.unwrap()[0].has_new_answer
}

async fn comment(records: &Records, number: usize) {
    (records
        .comment_on_document(AT(), id(number), Some(words()), said("Measured?"))
        .await)
        .unwrap();
}

#[tokio::test]
async fn should_be_read_and_answered_by_an_app_and_closed_by_the_person() {
    let (_folder, records, claude) = document("Paying takes four seconds today").await;
    comment(&records, 5).await;
    assert!(
        claude.read_document_comments(AT()).await.unwrap()[0]
            .read_by
            .is_some()
    );

    (claude
        .answer_document_comment(AT(), id(5), Some(said("In May")), None)
        .await)
        .unwrap();
    write(&claude, "Paying takes two seconds today").await;
    let change: AnswerChange =
        from_value(json!({ "version": 2, "was": "four", "is": "two" })).unwrap();
    (claude
        .answer_document_comment(AT(), id(5), None, Some(change.clone()))
        .await)
        .unwrap();

    let [one] = &comments(&records).await[..] else {
        panic!("one comment");
    };
    assert_eq!((&one.words, one.version), (&Some(words()), None));
    assert_eq!(one.answers.len(), 2);
    assert_eq!(one.answers[1].change, Some(change));
    assert!(one.is_new && has_new_answer(&records).await);

    records.note_answers_seen(AT()).await.unwrap();
    assert!(!has_new_answer(&records).await);
    records
        .close_document_comment(AT(), id(5), true)
        .await
        .unwrap();
    let late = claude
        .answer_document_comment(AT(), id(5), Some(said("Also")), None)
        .await;
    assert!(matches!(late, Err(RecordError::CommentClosed)));

    // What the person says opens it again, for an app to read.
    (records
        .answer_document_comment(AT(), id(5), Some(said("Again?")), None)
        .await)
        .unwrap();
    let one = &comments(&records).await[0];
    assert!(!one.is_closed && one.read_by.is_none());
}

#[tokio::test]
async fn should_make_what_an_app_changes_after_a_comment_another_version() {
    let (_folder, records, claude) = document("One").await;
    write(&claude, "Two").await;
    comment(&records, 5).await;
    write(&claude, "Three").await;
    write(&claude, "Four").await;

    assert_eq!(records.list_versions(AT()).await.unwrap().versions.len(), 3);
    assert_eq!(comments(&records).await[0].version, Some(2));
}

#[tokio::test]
async fn should_go_with_its_document_and_be_deleted_alone() {
    let (_folder, records, _) = document("One").await;
    comment(&records, 5).await;
    comment(&records, 6).await;
    let again = records
        .comment_on_document(AT(), id(6), None, said("Twice"))
        .await;
    assert!(matches!(again, Err(RecordError::CommentNotFound)));
    records.delete_document_comment(AT(), id(5)).await.unwrap();
    assert_eq!(comments(&records).await[0].id, id(6));

    records
        .delete_item(id(WORKSPACE), None, id(1), 1)
        .await
        .unwrap();
    let gone = records.list_document_comments(AT()).await;
    assert!(matches!(gone, Err(RecordError::ItemNotFound)));
}

#[tokio::test]
async fn should_be_kept_back_from_an_app_when_the_document_is() {
    let (_folder, records, _) = document("One").await;
    comment(&records, 5).await;
    (records
        .open_to_ai(vec![super::versions::ITSELF()], false)
        .await)
        .unwrap();
    let codex = app(&records, "Codex");

    assert!(codex.read_document_comments(AT()).await.is_err());
    assert!(
        codex
            .answer_document_comment(AT(), id(5), Some(said("Hi")), None)
            .await
            .is_err()
    );
}
