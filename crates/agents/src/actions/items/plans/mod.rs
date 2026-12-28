//! Plans, with their sections.

use schemars::JsonSchema;
use serde::Deserialize;
use strander_core::foundation::values::{Line, List};
use strander_core::records::{Content, Decision, Item, Look, Plan, Records};

use super::saving;
use crate::actions::done::Done;
use crate::actions::given::{line, text};
use crate::actions::refusal::Refusal;
use crate::actions::{given, places};

/// Something that was decided.
#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct GivenDecision {
    /// What was decided, in one line.
    title: String,
    /// The reason, as Markdown.
    #[serde(default)]
    why: Option<String>,
    /// What was not chosen, as Markdown.
    #[serde(default)]
    instead_of: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreatePlan {
    /// The id of the project it goes into.
    #[serde(default)]
    pub(in crate::actions) project: Option<String>,
    /// The id of a workspace instead, for what is in no project of it.
    #[serde(default)]
    pub(in crate::actions) workspace: Option<String>,
    /// The id of a folder there to put it in.
    #[serde(default)]
    pub(in crate::actions) folder: Option<String>,
    /// Its name, in one line of at most 120 characters.
    pub(in crate::actions) title: String,
    /// What is to be reached, as Markdown.
    #[serde(default)]
    pub(in crate::actions) goal: Option<String>,
    /// How, as Markdown.
    #[serde(default)]
    pub(in crate::actions) approach: Option<String>,
    /// What was decided and why.
    #[serde(default)]
    pub(in crate::actions) decisions: Option<Vec<GivenDecision>>,
    /// The steps in the order they are taken, each one line without a number.
    #[serde(default)]
    pub(in crate::actions) steps: Option<Vec<String>>,
    /// What nobody knows yet, as Markdown.
    #[serde(default)]
    pub(in crate::actions) open_questions: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangePlan {
    /// The id of the plan.
    pub(in crate::actions) id: String,
    /// The revision that you read last.
    pub(in crate::actions) revision: u32,
    /// Its new name.
    #[serde(default)]
    pub(in crate::actions) title: Option<String>,
    /// The whole new goal, as Markdown.
    #[serde(default)]
    pub(in crate::actions) goal: Option<String>,
    /// The whole new approach, as Markdown.
    #[serde(default)]
    pub(in crate::actions) approach: Option<String>,
    /// All decisions, also the ones that stay.
    #[serde(default)]
    pub(in crate::actions) decisions: Option<Vec<GivenDecision>>,
    /// All steps, also the ones that stay, each one line without a number.
    #[serde(default)]
    pub(in crate::actions) steps: Option<Vec<String>>,
    /// The whole new open questions, as Markdown.
    #[serde(default)]
    pub(in crate::actions) open_questions: Option<String>,
}

pub(in crate::actions) async fn create(
    records: &Records,
    takes: CreatePlan,
) -> Result<Done, Refusal> {
    let content = Content::Plan(Plan {
        goal: text("goal", takes.goal.as_deref())?,
        approach: text("approach", takes.approach.as_deref())?,
        decisions: decisions(takes.decisions.unwrap_or_default())?,
        steps: steps(&takes.steps.unwrap_or_default())?,
        open_questions: text("open_questions", takes.open_questions.as_deref())?,
        look: Look::default(),
    });
    let place = places::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    saving::create(
        records,
        place,
        takes.folder.as_deref(),
        &takes.title,
        content,
    )
    .await
}

pub(in crate::actions) async fn change(
    records: &Records,
    takes: ChangePlan,
) -> Result<Done, Refusal> {
    let at = places::item(records, &takes.id).await?;
    let Item { mut details, .. } = records.read_item(at.workspace, at.project, at.id).await?;
    let Content::Plan(plan) = &mut details.content else {
        return Err(Refusal::new(
            "This is no plan. change_document changes a document.",
        ));
    };
    if let Some(goal) = &takes.goal {
        plan.goal = text("goal", Some(goal))?;
    }
    if let Some(approach) = &takes.approach {
        plan.approach = text("approach", Some(approach))?;
    }
    if let Some(given) = takes.decisions {
        plan.decisions = decisions(given)?;
    }
    if let Some(given) = &takes.steps {
        plan.steps = steps(given)?;
    }
    if let Some(open_questions) = &takes.open_questions {
        plan.open_questions = text("open_questions", Some(open_questions))?;
    }
    if let Some(title) = &takes.title {
        details.title = line("title", title)?;
    }
    saving::save(records, at, takes.revision, details).await
}

fn steps(given: &[String]) -> Result<List<Line<300>, 100>, Refusal> {
    let steps = given.iter().map(|step| line("steps", step));
    given::list("steps", steps.collect::<Result<_, _>>()?)
}

fn decisions(given: Vec<GivenDecision>) -> Result<List<Decision, 50>, Refusal> {
    let decisions = given.iter().map(|decision| {
        Ok(Decision {
            title: Some(line("decisions", &decision.title)?),
            why: text("decisions", decision.why.as_deref())?,
            instead_of: text("decisions", decision.instead_of.as_deref())?,
        })
    });
    given::list("decisions", decisions.collect::<Result<_, Refusal>>()?)
}
