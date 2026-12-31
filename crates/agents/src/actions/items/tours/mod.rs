//! Tours of code: what to read in which order, each step with the lines that it explains.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::foundation::values::{CommitId, DiffSide, List, Way, Whole};
use strander_core::records::{
    Content, RecordError, Records, Tour, TourCode, TourLines, TourPull, TourStep,
};

use super::saving;
use crate::actions::done::Done;
use crate::actions::given::{line, text};
use crate::actions::places;
use crate::actions::refusal::Refusal;
use crate::actions::repositories::allowed_repository;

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
    /// The whole hash of the commit in which you counted the lines, as `git rev-parse HEAD` says it. For a tour of a pull
    /// request, its `head`.
    #[serde(default)]
    pub(in crate::actions) commit: Option<String>,
    /// The number of the pull request that it leads through, such as 128. Its steps show what this changed.
    #[serde(default)]
    pub(in crate::actions) pull_request: Option<i32>,
    /// The repository of the pull request, such as acme/shop. Needed only when there are several.
    #[serde(default)]
    pub(in crate::actions) repository: Option<String>,
    /// The `base` of the pull request, for steps with `is_before`.
    #[serde(default)]
    pub(in crate::actions) base: Option<String>,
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
    /// In a tour of a pull request, whether the lines are counted before the change, for lines that were taken out.
    #[serde(default)]
    is_before: Option<bool>,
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
    /// The `base` that the pull request has now, for steps with `is_before`.
    #[serde(default)]
    pub(in crate::actions) base: Option<String>,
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
    /// In a tour of a pull request, whether these lines are counted before the change.
    #[serde(default)]
    is_before: Option<bool>,
}

/// What an app counted lines in.
#[derive(Clone, Copy)]
struct Counted<'a> {
    commit: Option<&'a str>,
    base: Option<&'a str>,
    /// Whether the tour is about a pull request, whose files have two sides.
    is_pull: bool,
}

pub(in crate::actions) async fn create(
    records: &Records,
    takes: CreateTour,
) -> Result<Done, Refusal> {
    let counted = Counted {
        commit: takes.commit.as_deref(),
        base: takes.base.as_deref(),
        is_pull: takes.pull_request.is_some(),
    };
    let steps = steps(&takes.steps, counted)?;
    let place = places::place(records, Some(&takes.project), None).await?;
    let pull = match (takes.pull_request, place.project) {
        (Some(number), Some(project)) => {
            let number = Refusal::of("pull_request", Whole::new(number))?;
            let named = takes.repository.as_deref();
            let (_, repository) =
                allowed_repository(records, place.workspace, project, named).await?;
            Some(TourPull { repository, number })
        }
        _ => None,
    };
    let tour = Refusal::of("steps", Tour::new(text("text", &takes.text)?, pull, steps))?;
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
    let counted = Counted {
        commit: takes.commit.as_deref(),
        base: takes.base.as_deref(),
        is_pull: tour.pull.is_some(),
    };
    let steps = match (&takes.steps, &takes.change_steps) {
        (Some(_), Some(_)) => {
            return Err(Refusal::new(
                "Give either `steps` or `change_steps`, and not both.",
            ));
        }
        (Some(all), None) => steps(all, counted)?,
        (None, changes) => changed(tour.steps, changes.as_deref().unwrap_or_default(), counted)?,
    };
    let text = match &takes.text {
        Some(given) => text("text", given)?,
        None => tour.text,
    };
    details.content = Content::Tour(Refusal::of("steps", Tour::new(text, tour.pull, steps))?);
    if let Some(title) = &takes.title {
        details.title = line("title", title)?;
    }
    saving::save(records, at, takes.revision, details).await
}

/// A tour in the words in which an app changes it.
pub(super) fn describe(tour: &Tour, says: &mut Value) {
    says["text"] = json!(tour.text);
    if let Some(TourPull { repository, number }) = &tour.pull {
        says["repository"] = json!(repository);
        says["pull_request"] = json!(number);
    }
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
        if code.side == Some(DiffSide::Before) {
            says["is_before"] = true.into();
        }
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

fn steps(given: &[GivenStep], counted: Counted) -> Result<Steps, Refusal> {
    if given.is_empty() {
        return Err(Refusal::new("A tour without a step leads nowhere."));
    }
    let steps = given.iter().zip(1..).map(|(given, number)| {
        let step = || -> Result<TourStep, Refusal> {
            let step = TourStep {
                title: line::<120>("title", &given.title)?.into(),
                text: text("text", &given.text)?,
                code: code(given, counted)?,
            };
            Ok(step)
        };
        step().map_err(|why| in_step(number, why))
    });
    listed(steps.collect::<Result<_, _>>()?)
}

/// The steps with what is new in some of them. Lines that are given were counted now, so they come with a commit of their own.
fn changed(steps: Steps, changes: &[StepChange], counted: Counted) -> Result<Steps, Refusal> {
    let mut steps = steps.as_slice().to_vec();
    if (counted.commit.or(counted.base)).is_some()
        && (changes.iter()).all(|change| change.first_line.is_none())
    {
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
                new.title = line::<120>("title", title)?.into();
            }
            if let Some(given) = &change.text {
                new.text = text("text", given)?;
            }
            if change.file.is_some() || change.first_line.is_some() || change.last_line.is_some() {
                // Lines before the change stay there, until the app says something else.
                let was_before =
                    (new.code.as_ref()).is_some_and(|code| code.side == Some(DiffSide::Before));
                let file = match (&change.file, new.code) {
                    (Some(given), _) => file(given)?,
                    (None, Some(code)) => code.file,
                    (None, None) => return Err(Refusal::new(NO_FILE)),
                };
                let lines = lines(change.first_line, change.last_line)?;
                let is_before = change.is_before.or(was_before.then_some(true));
                let (commit, side) = counted.at(None, is_before)?;
                let code = TourCode::new(file, lines, commit, side);
                new.code = Some(Refusal::of("step", code)?);
            }
            Ok(new)
        };
        *step = new().map_err(|why| in_step(change.step, why))?;
    }
    listed(steps)
}

/// The code of a new step, or nothing for one of words alone.
fn code(given: &GivenStep, counted: Counted) -> Result<Option<TourCode>, Refusal> {
    let lines = lines(given.first_line, given.last_line)?;
    let Some(way) = &given.file else {
        return if lines.is_some() || given.commit.is_some() {
            Err(Refusal::new(NO_FILE))
        } else {
            Ok(None)
        };
    };
    let (commit, side) = counted.at(given.commit.as_deref(), given.is_before)?;
    Refusal::of("step", TourCode::new(file(way)?, lines, commit, side)).map(Some)
}

impl Counted<'_> {
    /// The commit that the lines of a step were counted in, which can have its own, and the side that they are on.
    fn at(
        self,
        own: Option<&str>,
        is_before: Option<bool>,
    ) -> Result<(Option<CommitId>, Option<DiffSide>), Refusal> {
        let is_before = is_before.unwrap_or(false);
        if !self.is_pull {
            return if is_before {
                Err(Refusal::new(
                    "`is_before` is for a tour of a pull request alone.",
                ))
            } else {
                Ok((commit_of(own.or(self.commit))?, None))
            };
        }
        let (all, side, name, takes) = if is_before {
            (self.base, DiffSide::Before, "base", "base")
        } else {
            (self.commit, DiffSide::After, "head", "commit")
        };
        match commit_of(own.or(all))? {
            Some(commit) => Ok((Some(commit), Some(side))),
            None => Err(Refusal(format!(
                "Give the `{name}` of the pull request as `{takes}`, so that Strander finds the lines again."
            ))),
        }
    }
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
