//! A new item, or what is changed in one, as the records take it.

use serde_json::{Value, json};
use strander_core::foundation::values::Id;
use strander_core::records::{Content, Item, ItemDetails, Records};

use crate::actions::done::Done;
use crate::actions::given::line;
use crate::actions::places::{self, ItemAt, Place, of_item};
use crate::actions::refusal::Refusal;

pub(super) async fn create(
    records: &Records,
    Place { workspace, project }: Place,
    folder: Option<&str>,
    title: &str,
    content: Content,
) -> Result<Done, Refusal> {
    let folder = folder
        .map(|folder| places::id("folder", folder))
        .transpose()?;
    let title = line("title", title)?;
    let details = ItemDetails { title, content };
    let item = records
        .create_item(workspace, project, Id::new(), folder, details)
        .await?;
    Ok(Done::at(saved(&item), of_item(workspace, &item)))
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
    Ok(Done::at(saved(&item), of_item(workspace, &item)))
}

/// What an app needs to go on with an item that it wrote.
fn saved(item: &Item) -> Value {
    json!({ "id": item.id, "title": item.details.title, "revision": item.revision })
}
