//! A trial: every action by three tools, `query`, `command` and `delete`, in place of a tool for each. An AI pays for the
//! fields of an action only once it asks for them, with [`HELP`], or gave wrong ones.

use std::sync::Arc;

use rmcp::model::{Tool, ToolAnnotations};
use serde_json::{Map, Value, json};
use strander_agents::actions::{self, Definition};

use crate::skills;

/// The action of `query` that says what others take.
const HELP: &str = "help";
const QUERY: &str = "query";
const COMMAND: &str = "command";
const DELETE: &str = "delete";

/// What takes something away. It is a tool of its own, so that an app can ask the person each time.
const TAKES_AWAY: [&str; 4] = ["undo_change", "unlink", "unlink_pull_request", "unpin"];

/// What an AI is told beside the words of Strander, which name the actions.
pub(crate) const HOW: &str = "- What is named here and in the guides, such as list_projects, is an action of the tools query, \
command and delete.\n";

/// What is to be done with a call.
pub(crate) enum Asks {
    /// It is answered here.
    Answer(Result<String, String>),
    Call(String, Map<String, Value>),
}

pub(crate) fn tools() -> Vec<Tool> {
    let all = actions::all();
    [
        (
            QUERY,
            "Read in Strander",
            "Reads in Strander and changes nothing.",
        ),
        (
            COMMAND,
            "Create and change in Strander",
            "Creates and changes things in Strander, and tells or asks the person something.",
        ),
        (
            DELETE,
            "Take away in Strander",
            "Takes something away in Strander: a change of your own, a link or a pin. Nothing else can be deleted.",
        ),
    ]
    .into_iter()
    .map(|(name, title, what)| tool(&all, name, title, what))
    .collect()
}

fn tool(all: &[Definition], name: &'static str, title: &str, what: &str) -> Tool {
    let own: Vec<_> = (all.iter())
        .filter(|action| tool_of(action) == name)
        .collect();
    let mut lines: Vec<_> = (own.iter())
        .map(|action| format!("- {}: {}", action.name, action.title))
        .collect();
    let mut names: Vec<_> = own.iter().map(|action| action.name).collect();
    if name == QUERY {
        lines.push(format!(
            "- {}: Read how to do a kind of work well. `guide` is one of {}",
            skills::READ_GUIDE,
            skills::names().join(", ")
        ));
        lines.push(format!(
            "- {HELP}: Read what actions do and take, of all three tools"
        ));
        names.extend([skills::READ_GUIDE, HELP]);
    }
    let description = format!(
        "{what} Before you use an action for the first time, ask for its fields, for all that you will need at once: query with \
         {{\"action\": \"help\", \"with\": {{\"actions\": [\"search\", \"create_ticket\"]}}}}. Do not guess them.\n{}",
        lines.join("\n")
    );
    let takes = json!({
        "type": "object",
        "properties": {
            "action": { "type": "string", "enum": names, "description": "What to do." },
            "with": { "type": "object", "description": "The fields of the action, as help gives them. Each takes `agent` too: your own name when several agents of one app work here at once." },
        },
        "required": ["action"],
        "additionalProperties": false,
    });
    let annotations = ToolAnnotations::with_title(title)
        .read_only(name == QUERY)
        .destructive(name == DELETE)
        .open_world(false);
    Tool::new(name, description, Arc::new(object(takes)))
        .with_title(title)
        .with_annotations(annotations)
}

pub(crate) fn asks(tool: &str, mut given: Map<String, Value>) -> Asks {
    let action = match given.remove("action") {
        Some(Value::String(action)) => action,
        _ => {
            return refuse("`action` is missing. The description of the tool lists them.".into());
        }
    };
    let with = match given.remove("with") {
        None | Some(Value::Null) => Map::new(),
        Some(Value::Object(with)) => with,
        Some(_) => return refuse("`with` is an object with the fields of the action.".into()),
    };
    if let Some(field) = given.keys().next() {
        return refuse(format!(
            "`{field}` does not belong beside `action`: the fields of the action go into `with`."
        ));
    }
    if tool == QUERY && action == HELP {
        return Asks::Answer(help(&with));
    }
    if tool == QUERY && action == skills::READ_GUIDE {
        return Asks::Answer(skills::guide(&with));
    }
    let all = actions::all();
    let Some(known) = all.iter().find(|one| one.name == action) else {
        return refuse(format!(
            "There is no action `{action}`. The descriptions of query, command and delete list them."
        ));
    };
    let right = tool_of(known);
    if tool != right {
        return refuse(format!("`{action}` is an action of the tool {right}."));
    }
    match actions::check(&action, with.clone()) {
        Ok(()) => Asks::Call(action, with),
        Err(why) => refuse(format!("{why}. {action} takes: {}", fields(known))),
    }
}

fn refuse(why: String) -> Asks {
    Asks::Answer(Err(why))
}

fn help(with: &Map<String, Value>) -> Result<String, String> {
    let wanted = with.get("actions").and_then(Value::as_array);
    let wanted = wanted.filter(|wanted| !wanted.is_empty()).ok_or(
        "`actions` is a list of the names of actions, such as [\"search\", \"create_ticket\"].",
    )?;
    let all = actions::all();
    let says = wanted.iter().map(|name| {
        let name = name.as_str().unwrap_or_default();
        if name == skills::READ_GUIDE {
            let guide = skills::tool();
            let what = guide.description.unwrap_or_default();
            return format!("{name}, of query: {what}");
        }
        match all.iter().find(|one| one.name == name) {
            Some(one) => format!(
                "{name}, of {}: {}\nIt takes: {}",
                tool_of(one),
                one.description,
                fields(one)
            ),
            None => format!("There is no action `{name}`."),
        }
    });
    Ok(says.collect::<Vec<_>>().join("\n\n"))
}

fn tool_of(action: &Definition) -> &'static str {
    match action {
        _ if TAKES_AWAY.contains(&action.name) => DELETE,
        _ if action.is_reading => QUERY,
        _ => COMMAND,
    }
}

fn fields(action: &Definition) -> String {
    let mut takes = action.takes.clone();
    // What all of them take stands in the tools.
    if let Some(Value::Object(fields)) = takes.get_mut("properties") {
        fields.remove("agent");
    }
    Value::Object(takes).to_string()
}

fn object(value: Value) -> Map<String, Value> {
    match value {
        Value::Object(fields) => fields,
        _ => Map::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ask(tool: &str, given: Value) -> Result<(String, Map<String, Value>), String> {
        match asks(tool, object(given)) {
            Asks::Answer(answer) => answer.map(|text| (text, Map::new())),
            Asks::Call(action, with) => Ok((action, with)),
        }
    }

    #[test]
    fn should_offer_every_action_by_exactly_one_tool() {
        let tools = tools();
        for action in actions::all() {
            let offers = tools.iter().filter(|tool| {
                let names = tool.input_schema["properties"]["action"]["enum"].as_array();
                names.unwrap().contains(&json!(action.name))
            });
            assert_eq!(offers.count(), 1, "{}", action.name);
        }
    }

    #[test]
    fn should_pass_on_what_fits_and_say_the_fields_of_what_does_not() {
        let fits = json!({"action": "search", "with": {"words": "rates"}});
        let (action, with) = ask(QUERY, fits).unwrap();
        assert_eq!(
            (action.as_str(), &with["words"]),
            ("search", &json!("rates"))
        );

        let why = ask(
            QUERY,
            json!({"action": "search", "with": {"query": "rates"}}),
        )
        .unwrap_err();
        assert!(
            why.contains("search takes: {") && why.contains("\"words\""),
            "{why}"
        );
        let why = ask(QUERY, json!({"action": "search", "words": "rates"})).unwrap_err();
        assert!(why.contains("go into `with`"), "{why}");
    }

    #[test]
    fn should_not_change_anything_by_a_query_or_take_away_by_a_command() {
        let why = ask(QUERY, json!({"action": "create_folder"})).unwrap_err();
        assert!(why.ends_with("the tool command."), "{why}");
        let why = ask(COMMAND, json!({"action": "undo_change"})).unwrap_err();
        assert!(why.ends_with("the tool delete."), "{why}");
    }

    #[test]
    fn should_help_with_several_actions_at_once() {
        let asks = json!({"action": "help", "with": {"actions": ["search", "unlink", "nothing"]}});
        let (says, _) = ask(QUERY, asks).unwrap();
        assert!(says.contains("search, of query") && says.contains("unlink, of delete"));
        assert!(says.contains("no action `nothing`"));
    }
}
