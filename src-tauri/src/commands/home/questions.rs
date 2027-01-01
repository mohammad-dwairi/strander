//! The questions of a project.

use serde::Deserialize;
use strander_core::foundation::values::Id;
use strander_core::records::{GivenAnswer, ProjectQuestion, QuestionDetails, Records};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct QuestionsOfProject {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
}

/// A question to ask. The page makes the id and keeps it for another try, so one intent makes one question.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewQuestion {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
    #[ts(type = "string")]
    id: Id,
    details: QuestionDetails,
}

/// What is asked from now on, and the revision that this was decided on.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct QuestionChange {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
    details: QuestionDetails,
}

/// What the person decided, at the revision they saw.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct QuestionDecision {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
    answer: GivenAnswer,
}

/// A question to open again or to delete, at the revision the person saw.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct OneQuestion {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
}

/// Every question of the project, the newest first.
#[tauri::command]
pub async fn list_questions(
    records: State<'_, Records>,
    args: Checked<QuestionsOfProject>,
) -> Result<Vec<ProjectQuestion>, CommandError> {
    let Checked(args) = args;
    Ok(records
        .list_questions(args.workspace_id, args.project_id)
        .await?)
}

/// Asks a question, or gives the one that has the id already.
#[tauri::command]
pub async fn ask_question(
    records: State<'_, Records>,
    args: Checked<NewQuestion>,
) -> Result<ProjectQuestion, CommandError> {
    let Checked(args) = args;
    let asked = records.ask_question(
        args.workspace_id,
        args.project_id,
        args.id,
        args.details,
        None,
    );
    Ok(asked.await?)
}

/// Changes what is asked.
#[tauri::command]
pub async fn change_question(
    records: State<'_, Records>,
    args: Checked<QuestionChange>,
) -> Result<ProjectQuestion, CommandError> {
    let Checked(args) = args;
    let changed = records.change_question(
        args.workspace_id,
        args.project_id,
        args.id,
        args.revision,
        args.details,
    );
    Ok(changed.await?)
}

/// Decides a question.
#[tauri::command]
pub async fn decide_question(
    records: State<'_, Records>,
    args: Checked<QuestionDecision>,
) -> Result<ProjectQuestion, CommandError> {
    let Checked(args) = args;
    let decided = records.decide_question(
        args.workspace_id,
        args.project_id,
        args.id,
        args.revision,
        args.answer,
    );
    Ok(decided.await?)
}

/// Opens a question again that was decided.
#[tauri::command]
pub async fn reopen_question(
    records: State<'_, Records>,
    args: Checked<OneQuestion>,
) -> Result<ProjectQuestion, CommandError> {
    let Checked(args) = args;
    Ok(records
        .reopen_question(args.workspace_id, args.project_id, args.id, args.revision)
        .await?)
}

/// Deletes a question for good.
#[tauri::command]
pub async fn delete_question(
    records: State<'_, Records>,
    args: Checked<OneQuestion>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .delete_question(args.workspace_id, args.project_id, args.id, args.revision)
        .await?)
}
