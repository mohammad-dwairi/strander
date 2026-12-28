use serde_json::{Value, json};
use strander_core::pages;
use strander_core::records::{
    ActivityOfPlace, Content, Decision, Document, Item, ItemDetails, Look, Page, Plan, Records,
    Scratch, Screens,
};
use strander_core::values::{Id, Line, List, Text};

use super::arguments::{
    ChangeDocument, ChangePage, ChangePlan, CreateDocument, CreatePage, CreatePlan, CreateScratch,
    GivenDecision, LinkRecords, Replacement,
};
use super::place::{self, ItemAt, Place, Record};
use super::{Done, Refusal, WorkPlace, find_place};
use crate::open::OpenNow;

pub(super) async fn create_plan(records: &Records, takes: CreatePlan) -> Result<Done, Refusal> {
    let content = Content::Plan(Plan {
        goal: text("goal", takes.goal.as_deref())?,
        approach: text("approach", takes.approach.as_deref())?,
        decisions: decisions(takes.decisions.unwrap_or_default())?,
        steps: steps(&takes.steps.unwrap_or_default())?,
        open_questions: text("open_questions", takes.open_questions.as_deref())?,
        look: Look::default(),
    });
    let place = place::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    create(
        records,
        place,
        takes.folder.as_deref(),
        &takes.title,
        content,
    )
    .await
}

pub(super) async fn create_document(
    records: &Records,
    takes: CreateDocument,
) -> Result<Done, Refusal> {
    let content = Content::Document(Document {
        text: text("text", Some(&takes.text))?,
        screens: takes.screens.map_or_else(Screens::default, Screens::from),
        look: Look::default(),
    });
    let place = place::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    create(
        records,
        place,
        takes.folder.as_deref(),
        &takes.title,
        content,
    )
    .await
}

pub(super) async fn create_scratch(
    records: &Records,
    takes: CreateScratch,
) -> Result<Done, Refusal> {
    let place = place::place(records, None, Some(&takes.workspace)).await?;
    let text = text("text", Some(&takes.text))?;
    let title = match takes.title {
        Some(title) => title,
        None => {
            let items = records.list_items(place.workspace, None).await?;
            let is_free = |name: &String| items.iter().all(|item| item.title.as_str() != name);
            (1..)
                .map(|number| format!("scratch{number}"))
                .find(is_free)
                .unwrap_or_default()
        }
    };
    create(
        records,
        place,
        None,
        &title,
        Content::Scratch(Scratch {
            text,
            look: Look::default(),
        }),
    )
    .await
}

pub(super) async fn create(
    records: &Records,
    Place { workspace, project }: Place,
    folder: Option<&str>,
    title: &str,
    content: Content,
) -> Result<Done, Refusal> {
    let folder = folder
        .map(|folder| place::id("folder", folder))
        .transpose()?;
    let title = line("title", title)?;
    let details = ItemDetails { title, content };
    let item = records
        .create_item(workspace, project, Id::new(), folder, details)
        .await?;
    Ok(Done::at(saved(&item), place_of(workspace, &item)))
}

pub(super) async fn change_plan(records: &Records, takes: ChangePlan) -> Result<Done, Refusal> {
    let at = place::item(records, &takes.id).await?;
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
    save(records, at, takes.revision, details).await
}

pub(super) async fn change_document(
    records: &Records,
    takes: ChangeDocument,
) -> Result<Done, Refusal> {
    let at = place::item(records, &takes.id).await?;
    let item = records.read_item(at.workspace, at.project, at.id).await?;
    let mut details = item.details;
    let written = match &mut details.content {
        Content::Document(document) => {
            if let Some(screens) = takes.screens {
                document.screens = screens.into();
            }
            &mut document.text
        }
        Content::Scratch(_) if takes.screens.is_some() => {
            return Err(Refusal::new("Only a document has `screens`."));
        }
        Content::Scratch(scratch) => &mut scratch.text,
        _ => {
            return Err(Refusal::new(
                "This is no document and no scratch. change_plan changes a plan, change_page a page and change_canvas a canvas.",
            ));
        }
    };
    rewrite(
        written,
        ("text", takes.text.as_deref()),
        takes.replace.as_deref(),
        item.revision == takes.revision,
    )?;
    if let Some(title) = &takes.title {
        details.title = line("title", title)?;
    }
    save(records, at, takes.revision, details).await
}

/// Puts a new text in the place of the one that is written, or other words in the place of a few of it.
fn rewrite<const MAX: usize>(
    written: &mut Text<MAX>,
    (field, whole): (&str, Option<&str>),
    replace: Option<&[Replacement]>,
    is_last_read: bool,
) -> Result<(), Refusal> {
    match (whole, replace) {
        (Some(_), Some(_)) => {
            return Err(Refusal(format!(
                "Give either `{field}` or `replace`, and not both."
            )));
        }
        (Some(whole), None) => *written = text(field, Some(whole))?,
        (None, Some(parts)) => {
            // The words to find are those of the revision that was read, so say that first.
            if !is_last_read {
                return Err(strander_core::records::RecordError::ItemChanged.into());
            }
            let mut whole = written.as_str().to_owned();
            for part in parts {
                let count = match part.find.is_empty() {
                    true => 0,
                    false => whole.matches(&part.find).count(),
                };
                if count != 1 {
                    return Err(Refusal(format!(
                        "Nothing was changed. The words to find have to be in the text exactly once, and these are there {count} times: {}",
                        shortened(&part.find)
                    )));
                }
                whole = whole.replacen(&part.find, &part.with, 1);
            }
            *written = text("replace", Some(&whole))?;
        }
        (None, None) => {}
    }
    Ok(())
}

pub(super) async fn create_page(records: &Records, takes: CreatePage) -> Result<Done, Refusal> {
    let html = text("html", Some(&takes.html))?;
    check_html(&html)?;
    let place = place::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    create(
        records,
        place,
        takes.folder.as_deref(),
        &takes.title,
        Content::Page(Page { html }),
    )
    .await
}

pub(super) async fn change_page(records: &Records, takes: ChangePage) -> Result<Done, Refusal> {
    let at = place::item(records, &takes.id).await?;
    let item = records.read_item(at.workspace, at.project, at.id).await?;
    let mut details = item.details;
    let Content::Page(page) = &mut details.content else {
        return Err(Refusal::new(
            "This is no page. change_document changes a document.",
        ));
    };
    rewrite(
        &mut page.html,
        ("html", takes.html.as_deref()),
        takes.replace.as_deref(),
        item.revision == takes.revision,
    )?;
    check_html(&page.html)?;
    if let Some(title) = &takes.title {
        details.title = line("title", title)?;
    }
    save(records, at, takes.revision, details).await
}

/// Tells an app what would do nothing in a page, so that it does not take it for done. What seals a page does not rely on it.
fn check_html(html: &Text<300_000>) -> Result<(), Refusal> {
    let lower = html.as_str().to_ascii_lowercase();
    if lower.trim().is_empty() {
        return Err(Refusal::new("A page without HTML shows nothing."));
    }
    for (found, why) in [
        (
            "<link",
            "A page loads nothing. Write the styles into a <style>. The typefaces of Strander are there already.",
        ),
        (
            "<iframe",
            "A page shows no other page. Write what is to be seen into this one.",
        ),
    ] {
        if lower.contains(found) {
            return Err(Refusal::new(why));
        }
    }
    if lower.contains("<script")
        && pages::words(html.as_str()).is_empty()
        && !lower.contains("<svg")
    {
        return Err(Refusal::new(
            "A page is a still picture until the person runs its code, and this one shows nothing then. Write into the HTML what is to be seen first.",
        ));
    }
    Ok(())
}

pub(super) async fn save(
    records: &Records,
    at: ItemAt,
    revision: u32,
    details: ItemDetails,
) -> Result<Done, Refusal> {
    let ItemAt {
        workspace,
        project,
        id,
    } = at;
    let item = records
        .change_item(workspace, project, id, revision, details)
        .await?;
    Ok(Done::at(saved(&item), place_of(workspace, &item)))
}

pub(super) async fn link(
    records: &Records,
    open: Option<&OpenNow>,
    takes: LinkRecords,
    is_linked: bool,
) -> Result<Done, Refusal> {
    let one = place::record(records, open, &takes.one).await?;
    let other = place::record(records, open, &takes.other).await?;
    match (one, other) {
        (Record::Item(one), Record::Item(other)) => {
            if (one.workspace, one.project) != (other.workspace, other.project) {
                return Err(Refusal::new(
                    "Only two things of one project can be linked.",
                ));
            }
            let at = (one.workspace, one.project);
            match is_linked {
                true => records.link_items(at.0, at.1, one.id, other.id).await?,
                false => records.unlink_items(at.0, at.1, one.id, other.id).await?,
            }
        }
        (Record::Item(item), Record::Ticket(at, ticket))
        | (Record::Ticket(at, ticket), Record::Item(item)) => {
            records.link_ticket(at, ticket, item.id, is_linked).await?;
        }
        (Record::Ticket(..), Record::Ticket(..)) => {
            return Err(Refusal::new(
                "Two tickets cannot be linked. Name the other one in the description or in a comment.",
            ));
        }
    }
    let about = find_place(records, open, &takes.one).await?;
    Ok(Done::at(json!({ "linked": is_linked }), about))
}

/// What an app needs to go on with an item that it wrote.
fn saved(item: &Item) -> Value {
    json!({ "id": item.id, "title": item.details.title, "revision": item.revision })
}

pub(super) fn place_of(workspace: Id, item: &Item) -> WorkPlace {
    WorkPlace {
        workspace_id: workspace,
        project_id: item.project_id,
        place: ActivityOfPlace::Item {
            id: item.id,
            kind: item.details.content.kind(),
            title: item.details.title.as_str().to_owned(),
        },
    }
}

pub(crate) fn line<const MAX: usize>(field: &str, given: &str) -> Result<Line<MAX>, Refusal> {
    Refusal::of(field, Line::parse(given))
}

/// A text with the line ends that Strander has.
pub(crate) fn text<const MAX: usize>(
    field: &str,
    given: Option<&str>,
) -> Result<Text<MAX>, Refusal> {
    let given = given.unwrap_or_default().replace("\r\n", "\n");
    Refusal::of(field, Text::parse(&given))
}

pub(super) fn list<T, const MAX: usize>(field: &str, all: Vec<T>) -> Result<List<T, MAX>, Refusal> {
    let checked = List::try_from(all);
    Refusal::of(field, checked)
}

fn steps(given: &[String]) -> Result<List<Line<300>, 100>, Refusal> {
    let steps = given.iter().map(|step| line("steps", step));
    list("steps", steps.collect::<Result<_, _>>()?)
}

fn decisions(given: Vec<GivenDecision>) -> Result<List<Decision, 50>, Refusal> {
    let decisions = given.iter().map(|decision| {
        Ok(Decision {
            title: Some(line("decisions", &decision.title)?),
            why: text("decisions", decision.why.as_deref())?,
            instead_of: text("decisions", decision.instead_of.as_deref())?,
        })
    });
    list("decisions", decisions.collect::<Result<_, Refusal>>()?)
}

fn shortened(text: &str) -> String {
    match text.char_indices().nth(120) {
        Some((end, _)) => format!("{}…", &text[..end]),
        None => text.to_owned(),
    }
}
