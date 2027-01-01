//! The questions of a project. An app asks, suggests and reads what was decided, and has no way to decide.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::foundation::values::{Id, List};
use strander_core::records::{
    ActivityOfPlace, GivenAnswer, Labels, PossibleAnswer, ProjectQuestion, QuestionDetails,
    RecordError, Records,
};

use super::done::{Done, moment};
use super::given::{line, text};
use super::places::{self, WorkPlace};
use super::refusal::Refusal;
use crate::open::OpenNow;

/// The most questions of an answer.
const MOST_QUESTIONS: usize = 100;

#[derive(Debug, Clone, Copy, PartialEq, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub(crate) enum QuestionState {
    Open,
    Decided,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ListQuestions {
    /// The id of the project.
    pub(super) project: String,
    /// Only those that are "open", or only those that are "decided".
    #[serde(default)]
    pub(super) state: Option<QuestionState>,
    /// Only those that have all of these labels.
    #[serde(default)]
    pub(super) labels: Option<Vec<String>>,
    /// How many to pass over, when an answer before said that there are more.
    #[serde(default)]
    pub(super) skip: Option<usize>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReadQuestion {
    /// The id of the project that it is in.
    pub(super) project: String,
    /// The id of the question.
    pub(super) question: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct AnswerToChoose {
    /// The answer, in one line of at most 200 characters.
    pub(super) answer: String,
    /// What it means to choose it, in at most 1000 characters.
    #[serde(default)]
    pub(super) means: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct SuggestedAnswer {
    /// The answer: one of those to choose from in the same words, or another one, in one line of at most 200 characters.
    pub(super) answer: String,
    /// Why this one, in a sentence or two of at most 2000 characters.
    pub(super) why: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct AddQuestion {
    /// The id of the project.
    pub(super) project: String,
    /// What is to be decided, as one question of at most 200 characters.
    pub(super) question: String,
    /// What the person has to know to answer it, as Markdown of at most 10000 characters. It can link to files and to what is in
    /// Strander, as a document can.
    #[serde(default)]
    pub(super) context: Option<String>,
    /// Words by which it is found with others, at most 20. list_questions and read_tracker have those that are used already: take these
    /// before you make up another.
    #[serde(default)]
    pub(super) labels: Option<Vec<String>>,
    /// The answers there are to choose from, at most 10. The person can give another one too.
    #[serde(default)]
    pub(super) answers: Option<Vec<AnswerToChoose>>,
    /// The answer that you would choose.
    #[serde(default)]
    pub(super) suggestion: Option<SuggestedAnswer>,
    /// The tickets that cannot begin before it is decided, by names such as PAY-12.
    #[serde(default)]
    pub(super) waiting: Option<Vec<String>>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeQuestion {
    /// The id of the project that it is in.
    pub(super) project: String,
    /// The id of the question.
    pub(super) id: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// What is asked from now on.
    #[serde(default)]
    pub(super) question: Option<String>,
    /// What one has to know to answer it, as Markdown.
    #[serde(default)]
    pub(super) context: Option<String>,
    /// All of its labels, also the ones that stay.
    #[serde(default)]
    pub(super) labels: Option<Vec<String>>,
    /// All of the answers there are to choose from, also the ones that stay.
    #[serde(default)]
    pub(super) answers: Option<Vec<AnswerToChoose>>,
    /// All of the tickets that wait for it, also the ones that stay.
    #[serde(default)]
    pub(super) waiting: Option<Vec<String>>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct SuggestAnswer {
    /// The id of the project that it is in.
    pub(super) project: String,
    /// The id of the question.
    pub(super) question: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// The answer: one of those to choose from in the same words, or another one, in one line of at most 200 characters.
    pub(super) answer: String,
    /// Why this one, in a sentence or two of at most 2000 characters.
    pub(super) why: String,
}

pub(super) async fn list(records: &Records, takes: ListQuestions) -> Result<Done, Refusal> {
    let (workspace, project) = places::project(records, "project", &takes.project).await?;
    let mut all = records.list_questions(workspace, project).await?;
    let mut labels: Vec<_> = (all.iter())
        .flat_map(|one| one.details.labels.as_slice())
        .map(|label| label.as_str().to_owned())
        .collect();
    labels.sort_unstable();
    labels.dedup();
    let wanted = takes.labels.unwrap_or_default();
    all.retain(|one| {
        let has = one.details.labels.as_slice();
        let is_asked = takes.state.is_none_or(|state| state == state_of(one));
        is_asked && (wanted.iter()).all(|label| has.iter().any(|one| one.as_str() == label.trim()))
    });
    all.sort_by_key(|one| one.decision.is_some());
    let skip = takes.skip.unwrap_or(0);
    let shown = all.iter().skip(skip).take(MOST_QUESTIONS).map(in_short);
    let mut says = json!({ "questions": shown.collect::<Vec<_>>(), "labels": labels });
    let left = all
        .len()
        .saturating_sub(skip)
        .saturating_sub(MOST_QUESTIONS);
    if left > 0 {
        says["more_questions"] = left.into();
    }
    Ok(Done::read(says))
}

pub(super) async fn read(records: &Records, takes: ReadQuestion) -> Result<Done, Refusal> {
    let (_, _, question) = find(records, &takes.project, "question", &takes.question).await?;
    Ok(Done::read(describe(records, &question).await?))
}

pub(super) async fn add(
    records: &Records,
    open: Option<&OpenNow>,
    takes: AddQuestion,
) -> Result<Done, Refusal> {
    let (workspace, project) = places::project(records, "project", &takes.project).await?;
    let waiting = takes.waiting.unwrap_or_default();
    let details = QuestionDetails {
        question: line("question", &takes.question)?,
        context: text("context", &takes.context.unwrap_or_default())?,
        labels: labels(&takes.labels.unwrap_or_default())?,
        answers: answers(&takes.answers.unwrap_or_default())?,
        waiting: tickets(records, open, project, &waiting).await?,
    };
    let suggestion = (takes.suggestion)
        .map(|given| suggested(&given.answer, &given.why))
        .transpose()?;
    let question = records
        .ask_question(workspace, project, Id::new(), details, suggestion)
        .await?;
    saved(records, workspace, project, &question).await
}

pub(super) async fn change(
    records: &Records,
    open: Option<&OpenNow>,
    takes: ChangeQuestion,
) -> Result<Done, Refusal> {
    let (workspace, project, found) = find(records, &takes.project, "id", &takes.id).await?;
    let mut details = found.details;
    if let Some(question) = &takes.question {
        details.question = line("question", question)?;
    }
    if let Some(context) = &takes.context {
        details.context = text("context", context)?;
    }
    if let Some(given) = &takes.labels {
        details.labels = labels(given)?;
    }
    if let Some(given) = &takes.answers {
        details.answers = answers(given)?;
    }
    if let Some(given) = &takes.waiting {
        details.waiting = tickets(records, open, project, given).await?;
    }
    let question = records
        .change_question(workspace, project, found.id, takes.revision, details)
        .await?;
    saved(records, workspace, project, &question).await
}

pub(super) async fn suggest(records: &Records, takes: SuggestAnswer) -> Result<Done, Refusal> {
    let (workspace, project, found) =
        find(records, &takes.project, "question", &takes.question).await?;
    let answer = suggested(&takes.answer, &takes.why)?;
    let question = records
        .suggest_answer(workspace, project, found.id, takes.revision, answer)
        .await?;
    saved(records, workspace, project, &question).await
}

/// The questions that the ticket waits for or waited for, for whoever reads it.
pub(super) async fn of_ticket(
    records: &Records,
    workspace: Id,
    project: Id,
    ticket: Id,
) -> Result<Vec<Value>, Refusal> {
    let all = records.list_questions(workspace, project).await?;
    let own = all
        .iter()
        .filter(|one| one.details.waiting.as_slice().contains(&ticket));
    Ok(own.map(in_short).collect())
}

fn state_of(question: &ProjectQuestion) -> QuestionState {
    match question.decision {
        Some(_) => QuestionState::Decided,
        None => QuestionState::Open,
    }
}

async fn find(
    records: &Records,
    project: &str,
    field: &str,
    id: &str,
) -> Result<(Id, Id, ProjectQuestion), Refusal> {
    let (workspace, project) = places::project(records, "project", project).await?;
    let id = places::id(field, id)?;
    let all = records.list_questions(workspace, project).await?;
    let found = all.into_iter().find(|one| one.id == id);
    Ok((
        workspace,
        project,
        found.ok_or(RecordError::QuestionNotFound)?,
    ))
}

fn labels(given: &[String]) -> Result<Labels, Refusal> {
    let given = given.iter().map(|label| line("labels", label));
    Refusal::of(
        "labels",
        List::try_from(given.collect::<Result<Vec<_>, _>>()?),
    )
}

fn answers(given: &[AnswerToChoose]) -> Result<List<PossibleAnswer, 10>, Refusal> {
    let given = given.iter().map(|one| {
        Ok(PossibleAnswer {
            answer: line("answer", &one.answer)?,
            means: text("means", one.means.as_deref().unwrap_or_default())?,
        })
    });
    Refusal::of(
        "answers",
        List::try_from(given.collect::<Result<Vec<_>, Refusal>>()?),
    )
}

async fn tickets(
    records: &Records,
    open: Option<&OpenNow>,
    project: Id,
    given: &[String],
) -> Result<List<Id, 50>, Refusal> {
    let mut tickets = Vec::new();
    for name in given {
        let (at, id) = places::ticket(records, open, name).await?;
        if at.project_id != project {
            return Err(Refusal::new(
                "A ticket that waits for a question is in the same project.",
            ));
        }
        tickets.push(id);
    }
    Refusal::of("waiting", List::try_from(tickets))
}

fn suggested(answer: &str, why: &str) -> Result<GivenAnswer, Refusal> {
    Ok(GivenAnswer {
        answer: line("answer", answer)?,
        why: text("why", why)?,
    })
}

async fn saved(
    records: &Records,
    workspace: Id,
    project: Id,
    question: &ProjectQuestion,
) -> Result<Done, Refusal> {
    let about = WorkPlace {
        workspace_id: workspace,
        project_id: Some(project),
        place: ActivityOfPlace::Question {
            id: question.id,
            title: question.details.question.as_str().to_owned(),
        },
    };
    Ok(Done::at(describe(records, question).await?, about))
}

/// The question with what it came to so far.
fn in_short(question: &ProjectQuestion) -> Value {
    let details = &question.details;
    let mut says = json!({ "id": question.id, "question": details.question });
    if !details.labels.as_slice().is_empty() {
        says["labels"] = json!(details.labels);
    }
    match (&question.decision, &question.suggestion) {
        (Some(decision), _) => {
            says["decided"] = json!({ "answer": decision.says.answer, "why": decision.says.why, "at": moment(decision.at) });
        }
        (None, suggestion) => {
            says["is_open"] = true.into();
            if let Some(suggestion) = suggestion {
                says["suggested"] = json!({ "answer": suggestion.says.answer, "why": suggestion.says.why,
                    "by": suggestion.app.as_ref().map_or("the person", |app| app.as_str()) });
            }
        }
    }
    says
}

/// All of the question.
async fn describe(records: &Records, question: &ProjectQuestion) -> Result<Value, Refusal> {
    let details = &question.details;
    let mut says = in_short(question);
    says["revision"] = question.revision.into();
    says["context"] = json!(details.context);
    says["answers"] = json!(details.answers);
    let mut waiting = Vec::new();
    for id in details.waiting.as_slice() {
        let found = places::find_place(records, None, &id.to_string()).await?;
        if let ActivityOfPlace::Ticket { name, title, .. } = found.place {
            waiting.push(json!({ "ticket": name, "title": title }));
        }
    }
    says["waiting"] = waiting.into();
    if !question.earlier.is_empty() {
        let earlier = question.earlier.iter().map(
            |one| json!({ "answer": one.says.answer, "why": one.says.why, "at": moment(one.at) }),
        );
        says["decided_before"] = earlier.collect();
    }
    let by = (question.author_app.as_ref()).map_or("the person", |app| app.as_str());
    says["asked_by"] = by.into();
    says["asked"] = moment(question.created_at).into();
    Ok(says)
}
