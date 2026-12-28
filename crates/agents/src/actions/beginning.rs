//! What an AI is told at its start of the project that it works for, so that it knows it without asking. It is paid for in every
//! session of the app, so it is short, and says where to read on.

use std::collections::HashMap;
use std::path::{Path, PathBuf};

use serde_json::{Value, json};
use strander_core::git::Repository;
use strander_core::records::{
    AppName, Board, ColumnMeaning, Project, Records, Sprint, SprintState, TicketKind, TrackerAt,
};
use strander_core::values::Id;

use super::Refusal;
use super::tickets::{meaning, name_of};
use crate::wire::Beginning;

/// The most characters of an overview. With what the helper says itself it stays below the 4,096 that Claude Code takes.
const LONGEST: usize = 2_100;
/// How many of them are kept for saying what was left out, and how many for what is written, which comes last.
const ROOM_FOR_COUNTS: usize = 120;
const ROOM_FOR_ITEMS: usize = 500;
const LONGEST_DESCRIPTION: usize = 240;
const LONGEST_NAME: usize = 70;
const MOST_ANNOUNCEMENTS: usize = 3;
const MOST_TRACKERS: usize = 2;
const MOST_UNDER_WAY: usize = 5;
const MOST_NEXT: usize = 3;
const MOST_CODEBASES: usize = 3;
const MOST_ITEMS: usize = 5;
const ITEMS: &str = "pinned_and_newest";
const OTHER_ITEMS: &str = "also_written";
/// The most projects of one folder that are named.
const MOST_PROJECTS: usize = 5;

type Holders = HashMap<Id, AppName>;

struct Of {
    workspace: Id,
    project: Project,
}

/// What an app is told that works in `folder`.
pub(crate) async fn begin(
    records: &Records,
    claims: &Holders,
    folder: &Path,
    uses_personal: bool,
) -> Result<Beginning, Refusal> {
    let given = folder.to_owned();
    let real = tokio::task::spawn_blocking(move || given.canonicalize().unwrap_or(given))
        .await
        .map_err(|error| Refusal(error.to_string()))?;
    let found = projects_of(records, &real).await?;
    let folder = cut(&folder.to_string_lossy(), 120);
    Ok(match found.as_slice() {
        [] => Beginning {
            place: format!(
                "You were started in {}, which is in no project of Strander{}. So none of the projects there is yours: leave Strander \
                 alone unless you are asked. When you go on in another folder, list_projects says whose it is.",
                json!(folder),
                match uses_personal {
                    true => "",
                    false => " that you may use",
                }
            ),
            overview: None,
        },
        [of] => Beginning {
            place: format!(
                "You were started in {}, which belongs to the project {} in Strander, with the id {}. Its overview is at the end. \
                 list_contents says all that it has, also what the overview left out.",
                json!(folder),
                json!(cut(of.project.details.name.as_str(), LONGEST_NAME)),
                of.project.id
            ),
            overview: Some(overview(records, claims, of).await?),
        },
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
                overview: None,
            }
        }
    })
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
        for path in paths {
            // One that Git cannot read has no worktrees to tell of.
            if let Some(repository) = Repository::at(&path)
                && let Ok(true) = repository.names_worktree_of(folder).await
            {
                mine.push(path);
            }
        }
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

/// The project in one line of JSON, in which no text can pass for something that Strander says. What matters most gets
/// its room first, and what there is no room for is counted.
async fn overview(records: &Records, claims: &Holders, of: &Of) -> Result<String, Refusal> {
    let (workspace, project) = (of.workspace, of.project.id);
    let details = &of.project.details;
    let mut overview = Overview(json!({
        "project": cut(details.name.as_str(), LONGEST_NAME),
        "goal": cut(details.description.as_str(), LONGEST_DESCRIPTION),
    }));
    let announcements = records.list_announcements(workspace, Some(project)).await?;
    let announced = announcements
        .iter()
        .map(|one| json!(cut(one.details.title.as_str(), LONGEST_NAME)));
    overview.add("announced", MOST_ANNOUNCEMENTS, announced.collect());

    let (mut trackers, mut doing, mut next) = (Vec::new(), Vec::new(), Vec::new());
    for summary in records.list_trackers(workspace, project).await? {
        let at = TrackerAt {
            workspace_id: workspace,
            project_id: project,
            id: summary.tracker.id,
        };
        let board = records.read_board(at).await?;
        trackers.push(tracker(&board, summary.open));
        doing.extend(tickets(&board, claims, ColumnMeaning::Doing));
        next.extend(tickets(&board, claims, ColumnMeaning::ToDo));
    }
    overview.add("trackers", MOST_TRACKERS, trackers);
    overview.add("under_way", MOST_UNDER_WAY, doing);
    overview.add("next", MOST_NEXT, next);

    let codebases = records.list_codebases(workspace, project).await?;
    let folders = codebases.iter().map(|one| json!(one.folder.as_path()));
    overview.add("codebases", MOST_CODEBASES, folders.collect());

    // What the person pinned matters most to them, and after it what was changed last.
    let mut items = records.list_items(workspace, Some(project)).await?;
    items.sort_by_key(|item| std::cmp::Reverse(item.updated_at));
    let pins = records.list_pins(workspace, Some(project)).await?;
    items.sort_by_key(|item| {
        let place = pins.iter().position(|pin| pin.id == item.id);
        place.unwrap_or(pins.len())
    });
    let is_pinned = |id| pins.iter().any(|pin| pin.id == id);
    let described = items.iter().map(|item| {
        let mut says = json!({ "id": item.id, "kind": item.kind, "title": cut(item.title.as_str(), LONGEST_NAME) });
        if is_pinned(item.id) {
            says["pinned"] = true.into();
        }
        says
    });
    let shown = overview.add(ITEMS, MOST_ITEMS, described.collect());
    // The others by their names alone, which take a third of the room.
    let named = items[shown..]
        .iter()
        .map(|item| json!(cut(item.title.as_str(), LONGEST_NAME)));
    overview.add(OTHER_ITEMS, usize::MAX, named.collect());
    Ok(overview.0.to_string())
}

fn tracker(board: &Board, open: u32) -> Value {
    let tracker = &board.tracker;
    let columns = tracker.columns.iter().map(|column| column.name.as_str());
    let mut says = json!({ "id": tracker.id, "key": tracker.key, "name": tracker.details.name, "open": open,
        "columns": columns.collect::<Vec<_>>() });
    if let Some(sprint) = running(board) {
        says["sprint"] = json!({ "number": sprint.sprint_number, "goal": cut(sprint.details.goal.as_str(), LONGEST_NAME),
            "days": sprint.details.days });
    }
    says
}

fn running(board: &Board) -> Option<&Sprint> {
    let is_on = board.tracker.details.uses_sprints;
    let mut sprints = board.sprints.iter().filter(|_| is_on);
    sprints.find(|sprint| sprint.state == SprintState::Running)
}

/// The tickets in the columns of that meaning, in the order of the person, each in one line. While a sprint runs, those to do
/// are the ones in it.
fn tickets(board: &Board, claims: &Holders, is: ColumnMeaning) -> Vec<Value> {
    let sprint = running(board).filter(|_| is == ColumnMeaning::ToDo);
    let of_it = (board.tickets.iter())
        .filter(|ticket| meaning(board, ticket) == Some(is) && ticket.kind != TicketKind::Epic)
        .filter(|ticket| sprint.is_none_or(|sprint| ticket.sprint_id == Some(sprint.id)));
    let lines = of_it.map(|ticket| {
        let mut line = format!(
            "{} {}",
            name_of(&board.tracker, ticket),
            cut(ticket.title.as_str(), LONGEST_NAME)
        );
        if let Some(holder) = claims.get(&ticket.id) {
            line.push_str(&format!(", taken by {}", holder.as_str()));
        }
        for pull in &ticket.pull_requests {
            line.push_str(&format!(", pull request #{}", pull.number));
        }
        json!(cut(&line, 2 * LONGEST_NAME))
    });
    lines.collect()
}

struct Overview(Value);

impl Overview {
    /// Adds the first `most` of `parts`, or as many as there is room for, and says how many. Of the others it says how many they
    /// are. Without any, the overview does not name them.
    fn add(&mut self, name: &str, most: usize, parts: Vec<Value>) -> usize {
        let all = parts.len();
        let is_of_items = [ITEMS, OTHER_ITEMS].contains(&name);
        let kept = if is_of_items { 0 } else { ROOM_FOR_ITEMS };
        let room = LONGEST - ROOM_FOR_COUNTS - kept;
        // The name with its signs, the count of the others, and a little for the counts of what comes after.
        let mut length = self.0.to_string().chars().count() + 2 * name.len() + 40;
        let mut taken = Vec::new();
        for part in parts.into_iter().take(most) {
            length += part.to_string().chars().count() + 1;
            if length > room {
                break;
            }
            taken.push(part);
        }
        let count = taken.len();
        if count > 0 {
            self.0[name] = taken.into();
        }
        // The items that are left out of one list are in the next one.
        if count < all && name != ITEMS {
            self.0["left_out"][name] = (all - count).into();
        }
        count
    }
}

/// The start of `text`, in one line.
fn cut(text: &str, most: usize) -> String {
    let words = text.split_whitespace().collect::<Vec<_>>().join(" ");
    match words.char_indices().nth(most) {
        Some((end, _)) => format!("{}…", &words[..end]),
        None => words,
    }
}
