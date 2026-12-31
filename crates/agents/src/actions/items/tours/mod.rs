//! Tours of code: what to read in which order, each step with the lines that it explains.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::foundation::values::{CommitId, List, Way, Whole};
use strander_core::records::{Content, RecordError, Records, Tour, TourCode, TourLines, TourStep};

use super::saving;
use crate::actions::done::Done;
use crate::actions::given::{line, text};
use crate::actions::places;
use crate::actions::refusal::Refusal;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateTour {
    /// The id of the project that has the codebase.
    pub(in crate::actions) project: String,
    /// The id of a folder there to put it in.
    #[serde(default)]
    pub(in crate::actions) folder: Option<String>,
    /// Its name, in one line of at most 120 characters, such as "How checkout works".
    pub(in crate::actions) title: String,
    /// The full picture, as Markdown, in a few sentences: what it is about, and where it starts and ends.
    pub(in crate::actions) text: String,
    /// The whole hash of the commit in which you counted the lines, as `git rev-parse HEAD` says it.
    #[serde(default)]
    pub(in crate::actions) commit: Option<String>,
    /// The steps, in the order in which they are read, 50 at most.
    pub(in crate::actions) steps: Vec<GivenStep>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct GivenStep {
    /// What there is to understand here, in one line of at most 120 characters.
    title: String,
    /// Why it is so, as Markdown. It stands in large letters beside the lines, and a link in it to some of these lights them up.
    text: String,
    /// The name of the folder of the codebase and the path in it, such as shop/src/price.ts. Without it the text has all of the
    /// window, such as for a diagram.
    #[serde(default)]
    file: Option<String>,
    /// The number of the first line that it is about. Without lines it is about the whole file.
    #[serde(default)]
    first_line: Option<i32>,
    /// The number of the last one, when it is about several.
    #[serde(default)]
    last_line: Option<i32>,
    /// The commit of this step alone, for a file of another repository.
    #[serde(default)]
    commit: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeTour {
    /// The id of the tour.
    pub(in crate::actions) id: String,
    /// The revision that you read last.
    pub(in crate::actions) revision: u32,
    /// Its new name.
    #[serde(default)]
    pub(in crate::actions) title: Option<String>,
    /// The new full picture.
    #[serde(default)]
    pub(in crate::actions) text: Option<String>,
    /// The whole hash of the commit in which you counted the lines that you give now. Every other step keeps its own.
    #[serde(default)]
    pub(in crate::actions) commit: Option<String>,
    /// Steps that say something else from now on. All others stay as they are.
    #[serde(default)]
    pub(in crate::actions) change_steps: Option<Vec<StepChange>>,
    /// All steps anew, instead of `change_steps`, to add, leave out or reorder some.
    #[serde(default)]
    pub(in crate::actions) steps: Option<Vec<GivenStep>>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct StepChange {
    /// The number of the step, from 1.
    step: usize,
    /// Its new title.
    #[serde(default)]
    title: Option<String>,
    /// Its new text.
    #[serde(default)]
    text: Option<String>,
    /// The file that it is about now. Give its lines too.
    #[serde(default)]
    file: Option<String>,
    /// The first line that it is about now, as that is counted in `commit`.
    #[serde(default)]
    first_line: Option<i32>,
    /// The last one, when it is about several.
    #[serde(default)]
    last_line: Option<i32>,
}

pub(in crate::actions) async fn create(
    records: &Records,
    takes: CreateTour,
) -> Result<Done, Refusal> {
    let steps = steps(&takes.steps, takes.commit.as_deref())?;
    let tour = Refusal::of("steps", Tour::new(text("text", &takes.text)?, steps))?;
    let place = places::place(records, Some(&takes.project), None).await?;
    saving::create(
        records,
        place,
        takes.folder.as_deref(),
        &takes.title,
        Content::Tour(tour),
    )
    .await
}

pub(in crate::actions) async fn change(
    records: &Records,
    takes: ChangeTour,
) -> Result<Done, Refusal> {
    let at = places::item(records, &takes.id).await?;
    let item = records.read_item(at.workspace, at.project, at.id).await?;
    // The numbers of the steps are those of the revision that was read, so say that first.
    if item.revision != takes.revision {
        return Err(RecordError::ItemChanged.into());
    }
    let mut details = item.details;
    let Content::Tour(tour) = details.content else {
        return Err(Refusal::new(
            "This is no tour. change_document changes a document and change_page a page.",
        ));
    };
    let commit = takes.commit.as_deref();
    let steps = match (&takes.steps, &takes.change_steps) {
        (Some(_), Some(_)) => {
            return Err(Refusal::new(
                "Give either `steps` or `change_steps`, and not both.",
            ));
        }
        (Some(all), None) => steps(all, commit)?,
        (None, changes) => changed(tour.steps, changes.as_deref().unwrap_or_default(), commit)?,
    };
    let text = match &takes.text {
        Some(given) => text("text", given)?,
        None => tour.text,
    };
    details.content = Content::Tour(Refusal::of("steps", Tour::new(text, steps))?);
    if let Some(title) = &takes.title {
        details.title = line("title", title)?;
    }
    saving::save(records, at, takes.revision, details).await
}

/// A tour in the words in which an app changes it.
pub(super) fn describe(tour: &Tour, says: &mut Value) {
    says["text"] = json!(tour.text);
    let steps = tour.steps.as_slice().iter().zip(1..).map(|(step, number)| {
        let mut says = json!({
            "step": number,
            "title": step.title,
            "text": step.text,
        });
        let Some(code) = &step.code else {
            return says;
        };
        says["file"] = json!(code.file);
        says["commit"] = json!(code.commit);
        if let Some(TourLines { from, to }) = code.lines {
            says["first_line"] = json!(from);
            says["last_line"] = json!(to);
        }
        says
    });
    says["steps"] = steps.collect();
}

/// Why lines or a commit alone say nothing.
const NO_FILE: &str = "Give the `file` that the lines are in.";

type Steps = List<TourStep, { Tour::MOST_STEPS }>;

fn steps(given: &[GivenStep], commit: Option<&str>) -> Result<Steps, Refusal> {
    if given.is_empty() {
        return Err(Refusal::new("A tour without a step leads nowhere."));
    }
    let steps = given.iter().zip(1..).map(|(given, number)| {
        let step = || -> Result<TourStep, Refusal> {
            let step = TourStep {
                title: line("title", &given.title)?,
                text: text("text", &given.text)?,
                code: code(given, commit)?,
            };
            Ok(step)
        };
        step().map_err(|why| in_step(number, why))
    });
    listed(steps.collect::<Result<_, _>>()?)
}

/// The steps with what is new in some of them. Lines that are given were counted now, so they come with a commit of their own.
fn changed(steps: Steps, changes: &[StepChange], commit: Option<&str>) -> Result<Steps, Refusal> {
    let mut steps = steps.as_slice().to_vec();
    if commit.is_some() && (changes.iter()).all(|change| change.first_line.is_none()) {
        return Err(Refusal::new(
            "`commit` goes with the lines that you counted in it, so give `first_line` for each step that you looked at.",
        ));
    }
    for change in changes {
        let count = steps.len();
        let place = (change.step.checked_sub(1)).and_then(|at| steps.get_mut(at));
        let Some(step) = place else {
            return Err(Refusal(format!(
                "There is no step {}. The tour has {count}.",
                change.step
            )));
        };
        let new = || -> Result<TourStep, Refusal> {
            let mut new = step.clone();
            if let Some(title) = &change.title {
                new.title = line("title", title)?;
            }
            if let Some(given) = &change.text {
                new.text = text("text", given)?;
            }
            if change.file.is_some() || change.first_line.is_some() || change.last_line.is_some() {
                let file = match (&change.file, new.code) {
                    (Some(given), _) => file(given)?,
                    (None, Some(code)) => code.file,
                    (None, None) => return Err(Refusal::new(NO_FILE)),
                };
                let lines = lines(change.first_line, change.last_line)?;
                let code = TourCode::new(file, lines, commit_of(commit)?);
                new.code = Some(Refusal::of("step", code)?);
            }
            Ok(new)
        };
        *step = new().map_err(|why| in_step(change.step, why))?;
    }
    listed(steps)
}

/// The code of a new step, or nothing for one of words alone.
fn code(given: &GivenStep, commit: Option<&str>) -> Result<Option<TourCode>, Refusal> {
    let lines = lines(given.first_line, given.last_line)?;
    let Some(way) = &given.file else {
        return if lines.is_some() || given.commit.is_some() {
            Err(Refusal::new(NO_FILE))
        } else {
            Ok(None)
        };
    };
    let commit = commit_of(given.commit.as_deref().or(commit))?;
    Refusal::of("step", TourCode::new(file(way)?, lines, commit)).map(Some)
}

fn in_step(number: usize, Refusal(why): Refusal) -> Refusal {
    Refusal(format!("Step {number}: {why}"))
}

fn listed(steps: Vec<TourStep>) -> Result<Steps, Refusal> {
    Refusal::of("steps", List::try_from(steps))
}

fn file(given: &str) -> Result<Way, Refusal> {
    Refusal::of("file", Way::parse(given))
}

fn lines(first: Option<i32>, last: Option<i32>) -> Result<Option<TourLines>, Refusal> {
    match (first, last) {
        (None, None) => Ok(None),
        (None, Some(_)) => Err(Refusal::new("Give `first_line` with `last_line`.")),
        (Some(first), last) => Ok(Some(TourLines {
            from: Refusal::of("first_line", Whole::new(first))?,
            to: Refusal::of("last_line", Whole::new(last.unwrap_or(first)))?,
        })),
    }
}

fn commit_of(given: Option<&str>) -> Result<Option<CommitId>, Refusal> {
    let commit = given.map(|given| {
        CommitId::parse(given)
            .ok_or("it is no whole hash of a commit, as git rev-parse HEAD says it")
    });
    Refusal::of("commit", commit.transpose())
}
