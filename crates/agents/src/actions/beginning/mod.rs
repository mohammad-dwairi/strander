//! What an AI is told at its start of the project that it works for, so that it knows it without asking. It is paid for in every
//! session of the app, so it is short, and says where to read on.

mod overview;

use std::path::{Path, PathBuf};

use serde_json::{Value, json};
use strander_core::code::git::Repository;
use strander_core::foundation::values::Id;
use strander_core::records::{Project, Records};
use tokio::task::{self, JoinSet};

use super::given::cut;
use super::instructions;
use super::refusal::Refusal;
use crate::claims::Holders;
use crate::wire::Beginning;
use overview::LONGEST_NAME;

/// The most projects of one folder that are named.
const MOST_PROJECTS: usize = 5;

struct Of {
    workspace: Id,
    project: Project,
}

/// What an app is told that works in `folder`, and the project whose instructions are in it.
pub(crate) async fn begin(
    records: &Records,
    claims: &Holders,
    folder: &Path,
) -> Result<(Beginning, Option<Project>), Refusal> {
    let given = folder.to_owned();
    let real = task::spawn_blocking(move || given.canonicalize().unwrap_or(given))
        .await
        .map_err(|error| Refusal(error.to_string()))?;
    let found = projects_of(records, &real).await?;
    let folder = cut(&folder.to_string_lossy(), 120);
    let beginning = match found.as_slice() {
        [] => Beginning {
            place: format!(
                "You were started in {}, which is in no project of Strander that is open to AI. So none of the projects there is yours: leave Strander \
                 alone unless you are asked. When you go on in another folder, list_projects says whose it is.",
                json!(folder)
            ),
            instructions: None,
            overview: None,
        },
        [of] => {
            let has_any = !of.project.details.instructions.as_str().is_empty();
            let instructions = has_any.then(|| instructions::words(&of.project));
            let length = instructions
                .as_ref()
                .map_or(0, |words| words.chars().count());
            let overview = overview::overview(records, claims, of, length).await?;
            let place = format!(
                "You were started in {}, which belongs to the project {} in Strander, with the id {}. Its overview is at the end. \
                 list_contents says all that it has, also what the overview left out.",
                json!(folder),
                json!(cut(of.project.details.name.as_str(), LONGEST_NAME)),
                of.project.id
            );
            let beginning = Beginning {
                place,
                instructions,
                overview: Some(overview),
            };
            return Ok((beginning, has_any.then(|| of.project.clone())));
        }
        several => {
            let named = several.iter().take(MOST_PROJECTS).map(|of| {
                json!({ "id": of.project.id, "name": cut(of.project.details.name.as_str(), LONGEST_NAME) })
            });
            Beginning {
                place: format!(
                    "You were started in {}, which belongs to {} projects in Strander: {}. Find out which one is meant before you \
                     change something there.",
                    json!(folder),
                    several.len(),
                    Value::from_iter(named)
                ),
                instructions: None,
                overview: None,
            }
        }
    };
    Ok((beginning, None))
}

/// The projects with the codebase that `folder` is in. When one codebase is in another one, the inner one counts. A worktree
/// can be anywhere, so the repositories are asked for theirs when no codebase has the folder.
async fn projects_of(records: &Records, folder: &Path) -> Result<Vec<Of>, Refusal> {
    let mut all: Vec<(PathBuf, Id, Project)> = Vec::new();
    for workspace in records.list_workspaces().await? {
        for project in records.list_projects(workspace.id).await? {
            for codebase in records.list_codebases(workspace.id, project.id).await? {
                let path = codebase.folder.as_path().to_owned();
                all.push((path, workspace.id, project.clone()));
            }
        }
    }
    let around = all.iter().map(|(path, ..)| path);
    let around = around.filter(|path| folder.starts_with(path));
    let mut mine: Vec<PathBuf> = (around.max_by_key(|path| path.components().count()))
        .cloned()
        .into_iter()
        .collect();
    if mine.is_empty() {
        let mut paths: Vec<_> = all.iter().map(|(path, ..)| path.clone()).collect();
        paths.sort();
        paths.dedup();
        // All at once, because an app does not wait for long at its start.
        let asked = paths.into_iter().map(|path| {
            let folder = folder.to_owned();
            async move {
                let repository = Repository::at(&path)?;
                // One that Git cannot read has no worktrees to tell of.
                let is_there = repository.names_worktree_of(&folder).await;
                is_there.unwrap_or(false).then_some(path)
            }
        });
        let asked: JoinSet<_> = asked.collect();
        mine = asked.join_all().await.into_iter().flatten().collect();
    }
    let of_mine = all.into_iter().filter(|(path, ..)| mine.contains(path));
    let mut found: Vec<Of> = Vec::new();
    for (_, workspace, project) in of_mine {
        if !found.iter().any(|of| of.project.id == project.id) {
            found.push(Of { workspace, project });
        }
    }
    Ok(found)
}
