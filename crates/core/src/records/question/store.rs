use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::{
    Decision, GivenAnswer, MOST_EARLIER, MOST_QUESTIONS, ProjectQuestion, QuestionDetails,
    Suggestion,
};
use crate::foundation::values::{Id, List};
use crate::records::RecordError;
use crate::records::database::changes::{Operation, Record};
use crate::records::database::columns::{Json, Moment};
use crate::records::database::{Store, Writing, is_taken};
use crate::records::people::who_writes;
use crate::records::places::place::Place;

/// The app of the author is with the people. A ticket that was deleted waits for nothing any more.
const QUESTIONS: &str = "SELECT questions.*, people.app,
      (SELECT json_group_array(value) FROM json_each(waiting) WHERE value IN (SELECT id FROM tickets)) AS still_waiting
    FROM questions JOIN people ON people.id = author_id";

impl Store {
    pub(super) fn list_questions(
        &self,
        workspace: Id,
        project: Id,
    ) -> Result<Vec<ProjectQuestion>, RecordError> {
        self.read_place(workspace, Some(project), |transaction, _| {
            let mut all = transaction.prepare_cached(&format!(
                "{QUESTIONS} WHERE project_id = ?1 ORDER BY questions.number DESC"
            ))?;
            let all = all.query_map([project], question_of)?;
            Ok(all.collect::<Result<_, _>>()?)
        })
    }

    pub(super) fn read_question(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<ProjectQuestion, RecordError> {
        self.read_place(workspace, Some(project), |transaction, at| {
            find(transaction, at, id)
        })
    }

    pub(super) fn ask_question(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        details: QuestionDetails,
        suggestion: Option<GivenAnswer>,
    ) -> Result<ProjectQuestion, RecordError> {
        self.write_place(workspace, Some(project), |transaction, at| {
            if is_taken(transaction, "questions", id)? {
                // One of another project is never told of.
                return find(transaction, at, id);
            }
            check_tickets(transaction, project, &details)?;
            let count: usize = transaction.query_row(
                "SELECT count(*) FROM questions WHERE project_id = ?1",
                [project],
                |row| row.get(0),
            )?;
            if count >= MOST_QUESTIONS {
                return Err(RecordError::TooManyQuestions);
            }
            let now = OffsetDateTime::now_utc();
            let question = ProjectQuestion {
                id,
                revision: 1,
                details,
                suggestion: suggestion.map(|says| suggested(transaction, says)),
                decision: None,
                earlier: Vec::new(),
                author_app: transaction.actor.app().cloned(),
                created_at: now,
                updated_at: now,
            };
            transaction.execute(
                "INSERT INTO questions
                 (id, workspace_id, project_id, revision, question, context, labels, answers, waiting, suggestion,
                  earlier, author_id, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, '[]', ?11, ?12, ?12)",
                params![
                    id,
                    workspace,
                    project,
                    question.revision,
                    question.details.question,
                    question.details.context,
                    Json(&question.details.labels),
                    Json(&question.details.answers),
                    Json(&question.details.waiting),
                    question.suggestion.as_ref().map(Json),
                    who_writes(transaction, now)?,
                    Moment(now)
                ],
            )?;
            let operation = at.begin(transaction, now)?;
            operation.created(Record::Question, id, &question)?;
            Ok(question)
        })
    }

    pub(super) fn change_question(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        revision: u32,
        details: QuestionDetails,
    ) -> Result<ProjectQuestion, RecordError> {
        self.write_question(workspace, project, id, revision, |transaction, before| {
            let labelled = QuestionDetails {
                labels: details.labels.clone(),
                ..before.details.clone()
            };
            if before.decision.is_some() && details != labelled {
                return Err(RecordError::QuestionDecided);
            }
            check_tickets(transaction, project, &details)?;
            Ok(ProjectQuestion { details, ..before })
        })
    }

    pub(super) fn suggest_answer(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        revision: u32,
        answer: GivenAnswer,
    ) -> Result<ProjectQuestion, RecordError> {
        self.write_question(workspace, project, id, revision, |transaction, before| {
            check_open(&before)?;
            Ok(ProjectQuestion {
                suggestion: Some(suggested(transaction, answer)),
                ..before
            })
        })
    }

    pub(super) fn decide_question(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        revision: u32,
        answer: GivenAnswer,
    ) -> Result<ProjectQuestion, RecordError> {
        self.write_question(workspace, project, id, revision, |transaction, before| {
            check_person(transaction)?;
            check_open(&before)?;
            let decision = Decision {
                says: answer,
                at: OffsetDateTime::now_utc(),
            };
            Ok(ProjectQuestion {
                decision: Some(decision),
                ..before
            })
        })
    }

    pub(super) fn reopen_question(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        revision: u32,
    ) -> Result<ProjectQuestion, RecordError> {
        self.write_question(
            workspace,
            project,
            id,
            revision,
            |transaction, mut before| {
                check_person(transaction)?;
                let decision = before.decision.take();
                before.earlier.splice(0..0, decision);
                before.earlier.truncate(MOST_EARLIER);
                Ok(before)
            },
        )
    }

    pub(super) fn delete_question(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, Some(project), |transaction, at| {
            check_person(transaction)?;
            find_at(transaction, at, id, revision)?;
            let operation = at.begin(transaction, OffsetDateTime::now_utc())?;
            delete(transaction, &operation, id)
        })
    }

    /// Keeps the question that `change` makes of the one that is there.
    fn write_question(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        revision: u32,
        change: impl FnOnce(&Writing<'_>, ProjectQuestion) -> Result<ProjectQuestion, RecordError>,
    ) -> Result<ProjectQuestion, RecordError> {
        self.write_place(workspace, Some(project), |transaction, at| {
            let before = find_at(transaction, at, id, revision)?;
            let after = change(transaction, before.clone())?;
            let mut operation = at.begin(transaction, OffsetDateTime::now_utc())?;
            if before.decision != after.decision {
                // Deciding is never a part of the writing right before it.
                operation = operation.of_several();
            }
            save(transaction, &operation, before, after)
        })
    }
}

/// An app asks and suggests, and what comes of it is up to the person.
fn check_person(transaction: &Writing<'_>) -> Result<(), RecordError> {
    match transaction.actor.app() {
        Some(_) => Err(RecordError::OnlyPersonDecides),
        None => Ok(()),
    }
}

fn check_open(question: &ProjectQuestion) -> Result<(), RecordError> {
    match question.decision {
        Some(_) => Err(RecordError::QuestionDecided),
        None => Ok(()),
    }
}

fn check_tickets(
    transaction: &Transaction<'_>,
    project: Id,
    details: &QuestionDetails,
) -> Result<(), RecordError> {
    for ticket in details.waiting.as_slice() {
        let is_there = transaction
            .prepare_cached(
                "SELECT 1 FROM tickets JOIN trackers ON trackers.id = tracker_id
                 WHERE tickets.id = ?1 AND project_id = ?2",
            )?
            .exists(params![ticket, project])?;
        if !is_there {
            return Err(RecordError::TicketNotFound);
        }
    }
    Ok(())
}

fn suggested(transaction: &Writing<'_>, says: GivenAnswer) -> Suggestion {
    Suggestion {
        says,
        app: transaction.actor.app().cloned(),
    }
}

/// Writes a question as it was before a change that is taken back.
pub(in crate::records) fn put_back(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    now: ProjectQuestion,
    back: ProjectQuestion,
) -> Result<(), RecordError> {
    save(transaction, operation, now, back).map(|_| ())
}

fn save(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    before: ProjectQuestion,
    after: ProjectQuestion,
) -> Result<ProjectQuestion, RecordError> {
    let after = ProjectQuestion {
        revision: before.revision + 1,
        updated_at: operation.at,
        ..after
    };
    transaction.execute(
        "UPDATE questions SET revision = ?2, question = ?3, context = ?4, labels = ?5, answers = ?6, waiting = ?7,
         suggestion = ?8, decision = ?9, earlier = ?10, updated_at = ?11 WHERE id = ?1",
        params![
            after.id,
            after.revision,
            after.details.question,
            after.details.context,
            Json(&after.details.labels),
            Json(&after.details.answers),
            Json(&after.details.waiting),
            after.suggestion.as_ref().map(Json),
            after.decision.as_ref().map(Json),
            Json(&after.earlier),
            Moment(after.updated_at)
        ],
    )?;
    operation.changed(Record::Question, after.id, &before, &after)?;
    Ok(after)
}

pub(in crate::records) fn delete(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    id: Id,
) -> Result<(), RecordError> {
    transaction.execute("DELETE FROM questions WHERE id = ?1", [id])?;
    operation.deleted_for_good(Record::Question, id)
}

/// The question `id` of that place.
pub(in crate::records) fn find(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
) -> Result<ProjectQuestion, RecordError> {
    transaction
        .prepare_cached(&format!(
            "{QUESTIONS} WHERE questions.id = ?1 AND project_id IS ?2"
        ))?
        .query_row(params![id, at.project], question_of)
        .optional()?
        .ok_or(RecordError::QuestionNotFound)
}

/// The same, when it is at `revision`.
fn find_at(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
    revision: u32,
) -> Result<ProjectQuestion, RecordError> {
    let question = find(transaction, at, id)?;
    match question.revision == revision {
        true => Ok(question),
        false => Err(RecordError::QuestionChanged),
    }
}

fn question_of(row: &Row<'_>) -> rusqlite::Result<ProjectQuestion> {
    let (Moment(created_at), Moment(updated_at)) = (row.get("created_at")?, row.get("updated_at")?);
    let Json(labels) = row.get("labels")?;
    let Json(answers): Json<List<_, _>> = row.get("answers")?;
    let Json(waiting): Json<List<_, _>> = row.get("still_waiting")?;
    let Json(earlier) = row.get("earlier")?;
    let (suggestion, decision): (Option<Json<Suggestion>>, Option<Json<Decision>>) =
        (row.get("suggestion")?, row.get("decision")?);
    Ok(ProjectQuestion {
        id: row.get("id")?,
        revision: row.get("revision")?,
        details: QuestionDetails {
            question: row.get("question")?,
            context: row.get("context")?,
            labels,
            answers,
            waiting,
        },
        suggestion: suggestion.map(|Json(suggestion)| suggestion),
        decision: decision.map(|Json(decision)| decision),
        earlier,
        author_app: row.get("app")?,
        created_at,
        updated_at,
    })
}

/// Deletes every question of a project. What the changes say of them goes with those of the project.
pub(in crate::records) fn remove_all_of(
    transaction: &Transaction<'_>,
    project: Id,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM questions WHERE project_id = ?1")?
        .execute([project])?;
    Ok(())
}
