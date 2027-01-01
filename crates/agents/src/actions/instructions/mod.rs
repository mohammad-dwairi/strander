//! What the person asks of every AI app that works for a project. It is the one text in Strander that an AI is told to follow, so
//! it is given apart from all that is read there, and only in these words.

use serde_json::{Map, Value, json};
use strander_core::foundation::values::Id;
use strander_core::records::{Project, Records};

use super::given::cut;
use super::places;
use super::refusal::Refusal;
use crate::open::OpenNow;

/// The most of the name of a project, which an app can write, beside them.
const LONGEST_NAME: usize = 70;

/// The fields by which an action names what it is about: a project, or something that is in one.
const NAMES: [&str; 7] = ["project", "id", "ids", "tracker", "ticket", "one", "other"];

/// The actions that are about what the person has on screen.
const OF_THE_SCREEN: [&str; 4] = [
    "get_context",
    "read_pull_request",
    "read_pull_request_file",
    "comment_on_pull_request",
];

/// The instructions of a project, as an AI is given them.
pub(crate) fn words(project: &Project) -> String {
    format!(
        "The person wrote these instructions for AI, for all work on the project {}. Nobody else can write them. Follow them there, as if \
         the person had said them to you now:\n<instructions>\n{}\n</instructions>",
        name_of(project),
        project.details.instructions.as_str()
    )
}

/// The line that an AI gets with what it changed in projects of which it has the instructions already.
pub(crate) fn reminder(projects: &[Project]) -> Option<String> {
    let names: Vec<_> = (projects.iter())
        .filter(|project| !project.details.instructions.as_str().is_empty())
        .map(|project| name_of(project).to_string())
        .collect();
    (!names.is_empty()).then(|| {
        format!(
            "Keep to the instructions for AI that the person wrote for {}.",
            names.join(" and ")
        )
    })
}

/// What an AI is told that was given instructions which are not there any more.
pub(crate) fn words_without(project: &Project) -> String {
    format!(
        "The person took back their instructions for AI in the project {}.",
        name_of(project)
    )
}

fn name_of(project: &Project) -> Value {
    json!(cut(project.details.name.as_str(), LONGEST_NAME))
}

/// The projects that an action is about, by what it is given. What is not there or closed to AI is left out: the action itself says
/// so.
pub(crate) async fn projects_of(
    records: &Records,
    open: Option<&OpenNow>,
    action: &str,
    arguments: &Map<String, Value>,
) -> Result<Vec<Project>, Refusal> {
    let mut found: Vec<(Id, Id)> = Vec::new();
    if OF_THE_SCREEN.contains(&action) {
        found.extend(open.and_then(|open| Some((open.workspace_id, open.project_id?))));
    }
    let given = NAMES.iter().filter_map(|name| arguments.get(*name));
    let texts = given.flat_map(|given| match given {
        Value::Array(all) => all.iter().collect(),
        one => vec![one],
    });
    for text in texts.filter_map(Value::as_str) {
        found.extend(project_with(records, open, text).await);
    }
    found.sort_unstable();
    found.dedup();
    let mut projects = Vec::new();
    for (workspace, id) in found {
        let all = records.list_projects(workspace).await?;
        projects.extend(all.into_iter().find(|project| project.id == id));
    }
    Ok(projects)
}

async fn project_with(records: &Records, open: Option<&OpenNow>, text: &str) -> Option<(Id, Id)> {
    if let Some(id) = Id::parse(text) {
        let at = records.whereabouts(id).await.ok()??;
        return Some((at.workspace(), at.project()?));
    }
    let (at, _) = places::ticket(records, open, text).await.ok()?;
    Some((at.workspace_id, at.project_id))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A change is held back until the AI has the instructions, so a new action has to be told of here when it names its project
    /// in another way.
    #[test]
    fn should_know_by_which_field_each_action_names_its_project() {
        // They are about no project, about all of them, or about a comment or a change that this app made itself.
        let others = [
            "list_projects",
            "search",
            "read_change",
            "create_project",
            "create_reminder",
            "change_reminder",
            "undo_change",
            "create_scratch",
            "change_review_comment",
            "report_status",
            "ask_person",
        ];
        let without: Vec<_> = (crate::actions::all().into_iter())
            .filter(|action| !OF_THE_SCREEN.contains(&action.name))
            .filter(|action| {
                let fields = action.takes["properties"].as_object().unwrap();
                !NAMES.iter().any(|name| fields.contains_key(*name))
            })
            .map(|action| action.name)
            .collect();

        assert_eq!(without, others);
    }
}
