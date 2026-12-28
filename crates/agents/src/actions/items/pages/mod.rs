//! Pages of HTML.

use schemars::JsonSchema;
use serde::Deserialize;
use strander_core::foundation::values::Text;
use strander_core::html_pages;
use strander_core::records::{Content, Page, Records};

use super::replacing::{Replacement, rewrite};
use super::saving;
use crate::actions::done::Done;
use crate::actions::given::{line, text};
use crate::actions::places;
use crate::actions::refusal::Refusal;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreatePage {
    /// The id of the project it goes into.
    #[serde(default)]
    pub(in crate::actions) project: Option<String>,
    /// The id of a workspace instead, for what is in no project of it.
    #[serde(default)]
    pub(in crate::actions) workspace: Option<String>,
    /// The id of a folder there to put it in.
    #[serde(default)]
    pub(in crate::actions) folder: Option<String>,
    /// Its name, in one line of at most 120 characters. It stands in a tab and not on the page.
    pub(in crate::actions) title: String,
    /// All of it as HTML, with its styles in a `<style>`. What stands in the body is enough.
    pub(in crate::actions) html: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangePage {
    /// The id of the page.
    pub(in crate::actions) id: String,
    /// The revision that you read last.
    pub(in crate::actions) revision: u32,
    /// Its new name.
    #[serde(default)]
    pub(in crate::actions) title: Option<String>,
    /// Parts of the HTML to replace, one after another.
    #[serde(default)]
    pub(in crate::actions) replace: Option<Vec<Replacement>>,
    /// The whole new HTML, instead of `replace`.
    #[serde(default)]
    pub(in crate::actions) html: Option<String>,
}

pub(in crate::actions) async fn create(
    records: &Records,
    takes: CreatePage,
) -> Result<Done, Refusal> {
    let html = text("html", Some(&takes.html))?;
    check_html(&html)?;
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
        Content::Page(Page { html }),
    )
    .await
}

pub(in crate::actions) async fn change(
    records: &Records,
    takes: ChangePage,
) -> Result<Done, Refusal> {
    let at = places::item(records, &takes.id).await?;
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
    saving::save(records, at, takes.revision, details).await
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
        && html_pages::words(html.as_str()).is_empty()
        && !lower.contains("<svg")
    {
        return Err(Refusal::new(
            "A page is a still picture until the person runs its code, and this one shows nothing then. Write into the HTML what is to be seen first.",
        ));
    }
    Ok(())
}
