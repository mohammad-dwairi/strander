use serde_json::{Value, json};
use strander_core::records::{
    Board, ColumnMeaning, Records, Sprint, SprintState, TicketKind, TrackerAt,
};

use super::Of;
use crate::actions::given::cut;
use crate::actions::places::name_of;
use crate::actions::refusal::Refusal;
use crate::actions::tickets::meaning;
use crate::claims::Holders;

/// The most characters of an overview, with the instructions of the person for the project, which take their room from it. With
/// what the helper says itself it stays below the 4,096 that Claude Code takes.
const LONGEST: usize = 1_700;

/// How many of them are kept for saying what was left out, and which part for what is written, which comes last.
const ROOM_FOR_COUNTS: usize = 120;

const PART_FOR_ITEMS: usize = 5;

const LONGEST_DESCRIPTION: usize = 240;

/// Which part of the overview the description has at most.
const PART_FOR_DESCRIPTION: usize = 8;

pub(super) const LONGEST_NAME: usize = 70;

const MOST_PINNED_NOTES: usize = 3;

/// How many are taken at most by the questions that are open, and by those that are decided, so that the work that is under
/// way has room beside them.
const ROOM_FOR_QUESTIONS: usize = 200;

const LONGEST_QUESTION: usize = 60;

const LONGEST_ANSWER: usize = 40;

const MOST_TRACKERS: usize = 2;

const MOST_UNDER_WAY: usize = 5;

const MOST_NEXT: usize = 3;

const MOST_CODEBASES: usize = 3;

const MOST_ITEMS: usize = 5;

const ITEMS: &str = "pinned_and_newest";

const OTHER_ITEMS: &str = "also_written";

/// The project in one line of JSON, in which no text can pass for something that Strander says. What matters most gets
/// its room first, and what there is no room for is counted. `instructions` is how long the instructions are.
pub(super) async fn overview(
    records: &Records,
    claims: &Holders,
    of: &Of,
    instructions: usize,
) -> Result<String, Refusal> {
    let (workspace, project) = (of.workspace, of.project.id);
    let details = &of.project.details;
    let longest = LONGEST.saturating_sub(instructions);
    let goal = LONGEST_DESCRIPTION.min(longest / PART_FOR_DESCRIPTION);
    let says = json!({
        "project": cut(details.name.as_str(), LONGEST_NAME),
        "goal": cut(details.description.as_str(), goal),
    });
    let mut overview = Overview { says, longest };
    let questions = records.list_questions(workspace, project).await?;
    let open = questions.iter().filter(|one| one.decision.is_none());
    let open = open.map(|one| json!(cut(one.details.question.as_str(), LONGEST_QUESTION)));
    overview.add_within("open_questions", ROOM_FOR_QUESTIONS, open.collect());
    let mut decided: Vec<_> = (questions.iter())
        .filter_map(|one| Some((one, one.decision.as_ref()?)))
        .collect();
    decided.sort_by_key(|(_, decision)| std::cmp::Reverse(decision.at));
    let decided = decided.iter().map(|(one, decision)| {
        let question = cut(one.details.question.as_str(), LONGEST_QUESTION);
        let answer = cut(decision.says.answer.as_str(), LONGEST_ANSWER);
        json!(format!("{question} {answer}"))
    });
    overview.add_within("decided", ROOM_FOR_QUESTIONS, decided.collect());

    let notes = records.list_pinned_notes(workspace, Some(project)).await?;
    let titles = notes
        .iter()
        .map(|one| json!(cut(one.details.title.as_str(), LONGEST_NAME)));
    overview.add("notes", MOST_PINNED_NOTES, titles.collect());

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
    Ok(overview.says.to_string())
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

struct Overview {
    says: Value,
    longest: usize,
}

impl Overview {
    /// Adds as many of `parts` as `room` has space for, one at least, and says how many the others are.
    fn add_within(&mut self, name: &str, room: usize, parts: Vec<Value>) {
        let mut left = room;
        let fits = parts.iter().enumerate().take_while(|(at, part)| {
            let length = part.to_string().chars().count() + 1;
            let is_in = *at == 0 || length <= left;
            left = left.saturating_sub(length);
            is_in
        });
        let most = fits.count();
        self.add(name, most, parts);
    }

    /// Adds the first `most` of `parts`, or as many as there is room for, and says how many. Of the others it says how many they
    /// are. Without any, the overview does not name them.
    fn add(&mut self, name: &str, most: usize, parts: Vec<Value>) -> usize {
        let all = parts.len();
        let is_of_items = [ITEMS, OTHER_ITEMS].contains(&name);
        let kept = match is_of_items {
            true => 0,
            false => self.longest / PART_FOR_ITEMS,
        };
        let room = self.longest.saturating_sub(ROOM_FOR_COUNTS + kept);
        // The name with its signs, the count of the others, and a little for the counts of what comes after.
        let mut length = self.says.to_string().chars().count() + 2 * name.len() + 40;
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
            self.says[name] = taken.into();
        }
        // The items that are left out of one list are in the next one.
        if count < all && name != ITEMS {
            self.says["left_out"][name] = (all - count).into();
        }
        count
    }
}
