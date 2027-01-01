use serde_json::{Value, json};

use crate::support::{app, call, open};

const WORKSPACE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00";
const PROJECT: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";
const QUESTION: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0";

#[test]
fn should_ask_change_decide_reopen_list_and_delete_a_question() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let workspace = json!({"id": WORKSPACE, "name": "Acme"});
    call(&window, "create_workspace", json!({ "args": workspace })).unwrap();
    let project = json!({"workspaceId": WORKSPACE, "id": PROJECT, "details": {"name": "Shop", "description": "", "instructions": ""}, "colour": "blue", "isOpenToAi": true});
    call(&window, "create_project", json!({ "args": project })).unwrap();
    let call = |command: &str, more: Value| {
        let mut args = json!({"workspaceId": WORKSPACE, "projectId": PROJECT});
        let fields = args.as_object_mut().unwrap();
        fields.extend(more.as_object().unwrap().clone());
        call(&window, command, json!({ "args": args }))
    };
    let mut details = json!({"question": "How long may a price stay?", "context": "", "labels": ["prices"], "answers": [], "waiting": []});

    let asked = call("ask_question", json!({"id": QUESTION, "details": details})).unwrap();
    assert_eq!(
        (&asked["details"], &asked["decision"]),
        (&details, &Value::Null)
    );
    details["context"] = "It is read from the cache.".into();
    let change = json!({"id": QUESTION, "revision": 1, "details": details});
    let changed = call("change_question", change).unwrap();
    assert_eq!(changed["revision"], 2);
    let answer = json!({"answer": "One hour", "why": ""});
    let late = json!({"id": QUESTION, "revision": 1, "answer": answer});
    let refusal = call("decide_question", late).unwrap_err();
    assert_eq!(refusal["code"], "question.changed");
    let decided = json!({"id": QUESTION, "revision": 2, "answer": answer});
    let decided = call("decide_question", decided).unwrap();
    assert_eq!(decided["decision"]["says"], answer);
    let reopened = json!({"id": QUESTION, "revision": 3});
    let reopened = call("reopen_question", reopened).unwrap();
    assert_eq!(reopened["earlier"], json!([decided["decision"]]));
    assert_eq!(call("list_questions", json!({})), Ok(json!([reopened])));

    call("delete_question", json!({"id": QUESTION, "revision": 4})).unwrap();

    assert_eq!(call("list_questions", json!({})), Ok(json!([])));
}
