//! What holds for every command: that it is in each list, who may call it, and what an AI app has for it. A new command is added to
//! [`COMMANDS`].

mod access;
mod agents_in_step;
mod capabilities;
mod command_list;

/// A command, and arguments it accepts.
pub struct Command {
    pub name: &'static str,
    pub valid_args: &'static str,
    /// The code of the error it answers those with in [`app`](crate::support::app), which has no workspace; `None` when it succeeds.
    pub fails_with: Option<&'static str>,
}

/// Every command of the app.
pub const COMMANDS: &[Command] = &[
    Command {
        name: "add_comment",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "ticketId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f20", "text": "96 ms"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "add_criterion",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "ticketId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f20", "text": "One request"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "add_review_comment",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee1", "spot": {"commit": "9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b", "path": "src/pay.ts", "side": "after", "from": 3, "to": 5}, "text": "Why?"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "allow_pull_requests",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "repository": "acme/shop"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "allow_worktrees",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "isAllowed": true}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "answer_agent",
        valid_args: r#"{"questionId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "text": "Twice"}"#,
        fails_with: None,
    },
    Command {
        name: "arrange_ticket",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "properties": [{"name": "due", "value": null}], "spot": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "attach_files",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "ticketId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_pinned_note",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "revision": 1, "details":
            {"title": "Code freeze", "text": "Only fixes"}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "ask_question",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "details":
            {"question": "How long may a price stay?", "context": "", "labels": ["prices"], "answers": [{"answer": "One hour", "means": ""}], "waiting": []}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_question",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "revision": 1, "details":
            {"question": "How long may a price stay?", "context": "", "labels": ["prices"], "answers": [{"answer": "One hour", "means": ""}], "waiting": []}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "decide_question",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "revision": 1, "answer": {"answer": "One hour", "why": ""}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "delete_question",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "revision": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_questions",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "reopen_question",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "revision": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_comment",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "ticketId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f20", "revision": 1, "text": "96 ms"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_criterion",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "ticketId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f20", "text": "One request", "isDone": true}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_folder",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ec0", "revision": 1, "name": "Payments"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_versions",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_version",
        valid_args: r#"{"document": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0"}, "number": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "save_version",
        valid_args: r#"{"document": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0"}, "revision": 1, "name": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "go_back_to_version",
        valid_args: r#"{"document": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0"}, "revision": 2, "number": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "note_versions_seen",
        valid_args: r#"{"document": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0"}, "number": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_document_comments",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "comment_on_document",
        valid_args: r#"{"document": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb1", "words": {"said": "four seconds", "before": "takes", "after": "today"}, "text": "Measured?"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "answer_document_comment",
        valid_args: r#"{"comment": {"document": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb1"}, "text": "Yes"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "close_document_comment",
        valid_args: r#"{"comment": {"document": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb1"}, "isClosed": true}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "delete_document_comment",
        valid_args: r#"{"document": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb1"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "note_answers_seen",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_item",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0", "revision": 1, "details":
            {"title": "Raft in one page", "content": {"kind": "document", "text": "One leader", "screens": "headings"}}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_project",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "revision": 1, "details":
            {"name": "Checkout speed", "description": "Checkout answers in under 400 ms", "instructions": ""}, "colour": "blue"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_reminder",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "revision": 1, "details":
            {"text": "Ask Lena", "day": "2027-01-11", "time": null}, "isDone": true}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_review_comment",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee1", "revision": 1, "text": "Why?"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_sprint",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "revision": 1, "details": {"goal": "Pay", "days": {"first": "2027-01-04", "last": "2027-01-17"}}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_ticket",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "revision": 1, "text": {"title": "Pay", "description": ""}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_tracker",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "revision": 1, "details": {"name": "Work", "usesSprints": true}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_workspace",
        valid_args: r#"{"id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "revision": 1, "name": "Acme"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "check_code_files",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "paths": ["main.rs"]}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "check_update",
        valid_args: r#"{}"#,
        fails_with: None,
    },
    Command {
        name: "choose_notifications",
        valid_args: r#"{"reminders": true, "agents": false}"#,
        fails_with: None,
    },
    Command {
        name: "close_terminal",
        valid_args: r#"{"id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ef0"}"#,
        fails_with: None,
    },
    Command {
        name: "commit_files",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "message": "Ask once", "paths": ["src/main.rs"]}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "create_pinned_note",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "details":
            {"title": "Code freeze", "text": "Only fixes"}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "create_branch",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "name": "faster", "at": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "create_code_entry",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "path": "src/main.rs", "isFolder": false}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "create_folder",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ec0", "parentId": null, "name": "Payments"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "create_item",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0", "folderId": null, "details":
            {"title": "Raft in one page", "content": {"kind": "document", "text": "One leader", "screens": "headings"}}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "create_project",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "details":
            {"name": "Checkout speed", "description": "Checkout answers in under 400 ms", "instructions": ""}, "colour": "teal", "isOpenToAi": true}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "create_pull_request",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "new": {"branch": "faster", "into": "main", "title": "Ask once", "text": "", "isDraft": true}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "create_reminder",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "details":
            {"text": "Ask Lena", "day": "2027-01-11", "time": null}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "create_sprint",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "details": {"goal": "Pay", "days": {"first": "2027-01-04", "last": "2027-01-17"}}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "create_ticket",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "start": {"kind": "task", "title": "Pay", "partOf": null}, "properties": [{"name": "points", "value": 3}], "spot": {"beforeId": null}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "create_tracker",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "key": "PAY", "details": {"name": "Work", "usesSprints": true}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "create_workspace",
        valid_args: r#"{"id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "name": "Acme"}"#,
        fails_with: None,
    },
    Command {
        name: "decide_agent",
        valid_args: r#"{"app": "Claude Code", "isAllowed": true}"#,
        fails_with: None,
    },
    Command {
        name: "delete_pinned_note",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "revision": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "delete_attachment",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "ticketId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f40"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "delete_code_entry",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "path": "src/main.rs"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "delete_comment",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "ticketId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f20", "revision": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "delete_criterion",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "ticketId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f20"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "delete_folder",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ec0", "revision": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "delete_item",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0", "revision": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "delete_project",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea0", "revision": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "delete_reminder",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "revision": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "delete_review_comment",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee1", "revision": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "delete_sprint",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "revision": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "delete_ticket",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "revision": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "delete_tracker",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "revision": 1}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "dismiss_agent",
        valid_args: r#"{"id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10"}"#,
        fails_with: None,
    },
    Command {
        name: "end_window",
        valid_args: r#"{}"#,
        fails_with: None,
    },
    Command {
        name: "fetch_commits",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "find_code_files",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "sought": "price"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "find_code_lines",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "sought": "price"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "find_pull_requests",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "find_records",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "sought": "price"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "find_window",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "itemId": null}"#,
        fails_with: None,
    },
    Command {
        name: "finish_sprint",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "nextId": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "forget_agent",
        valid_args: r#"{"app": "Claude Code"}"#,
        fails_with: None,
    },
    Command {
        name: "go_to_terminal",
        valid_args: r#"{"id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ef0"}"#,
        fails_with: None,
    },
    Command {
        name: "import_page",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0", "folderId": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "install_update",
        valid_args: r#"{"version": "9.9.9"}"#,
        fails_with: Some("update.changed"),
    },
    Command {
        name: "link_codebase",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "link_items",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0", "otherId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb1"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "link_ticket",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "ticketId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "itemId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f30", "isLinked": true}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_activity",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_activity_during",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "during": {"from": "2027-01-10T22:00:00Z", "until": "2027-01-11T22:00:00Z"}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_pinned_notes",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_apps",
        valid_args: r#"{}"#,
        fails_with: None,
    },
    Command {
        name: "list_branches",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_code_folders",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "folders": ["", "src"]}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_codebases",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_commits",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "branch": null, "find": null, "author": null, "skip": 0}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_folders",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_items",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_linked_tickets",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "itemId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f30"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_pins",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_projects",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_pull_request_files",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7, "base": "4f1c2ab84f1c2ab84f1c2ab84f1c2ab84f1c2ab8", "head": "9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_pull_requests",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_recent_items",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "most": 100}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_reminders",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_running_programs",
        valid_args: "{}",
        fails_with: None,
    },
    Command {
        name: "list_trackers",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_workspaces",
        valid_args: "{}",
        fails_with: None,
    },
    Command {
        name: "list_worktrees",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "look_up_record",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "move_elsewhere",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ec0", "to": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e01", "projectId": null, "folderId": null}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "move_folder",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ec0", "parentId": null, "beforeId": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "move_item",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ec0", "folderId": null, "beforeId": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "note_open",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "recordId": null, "codebaseId": null, "file": null, "pullRequest": null}"#,
        fails_with: None,
    },
    Command {
        name: "note_window",
        valid_args: r#"{"workspaceId": null}"#,
        fails_with: None,
    },
    Command {
        name: "open_attachment",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "ticketId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f40"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "open_code_file",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "path": "main.rs", "line": 1, "app": "dev.zed.Zed"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "open_extension",
        valid_args: "{}",
        fails_with: Some("agents.no-app"),
    },
    Command {
        name: "open_gh_page",
        valid_args: r#"{}"#,
        fails_with: None,
    },
    Command {
        name: "open_on_github",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "open_new_to_ai",
        valid_args: r#"{"isOpen": false}"#,
        fails_with: None,
    },
    Command {
        name: "open_to_ai",
        valid_args: r#"{"places": [{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null}], "isOpen": true}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_ai_access",
        valid_args: "{}",
        fails_with: None,
    },
    Command {
        name: "open_terminal",
        valid_args: r#"{"id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ef0", "columns": 80, "rows": 24, "start": {"in": "home"}}"#,
        fails_with: None,
    },
    Command {
        name: "open_web_page",
        valid_args: r#"{"address": "https://example.com/raft"}"#,
        fails_with: None,
    },
    Command {
        name: "pull_commits",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "kind": "usual"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "push_commits",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_blame",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "commit": "4f1c2ab84f1c2ab84f1c2ab84f1c2ab84f1c2ab8", "path": "src/main.rs"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_board",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_change",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "id": 1}"#,
        fails_with: Some("change.not-found"),
    },
    Command {
        name: "read_code_file",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "path": "src/main.rs", "known": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_commit",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "commit": "4f1c2ab84f1c2ab84f1c2ab84f1c2ab84f1c2ab8"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_commit_file",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "commit": "4f1c2ab84f1c2ab84f1c2ab84f1c2ab84f1c2ab8", "path": "src/main.rs"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_committed_file",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "path": "src/main.rs"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_git_state",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_item",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_last_saved",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_notifications",
        valid_args: "{}",
        fails_with: None,
    },
    Command {
        name: "read_pull_request",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_pull_request_commit",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "commit": "9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_pull_request_file",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "base": "4f1c2ab84f1c2ab84f1c2ab84f1c2ab84f1c2ab8", "head": "9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b", "path": "src/pay.ts", "pathBefore": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_pull_request_image",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "address": "https://github.com/acme/shop/raw/main/logo.png"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "link_pull_request",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "ticketId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ef0", "codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_pull_requests_by_number",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "numbers": [7, 8]}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_tickets_of_pull_request",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "open_window",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "tabId": null, "codebaseId": null}"#,
        fails_with: None,
    },
    Command {
        name: "set_pin",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0",
            "page": "home", "isPinned": true}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "unlink_pull_request",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "ticketId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ef0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_pulse",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "days": ["2027-01-10T22:00:00Z"], "today": "2027-01-11"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_review",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_terminal",
        valid_args: r#"{"id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ef0"}"#,
        fails_with: Some("terminal.not-found"),
    },
    Command {
        name: "read_ticket",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_update",
        valid_args: r#"{}"#,
        fails_with: None,
    },
    Command {
        name: "read_worktree",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "worktree": "0123456789abcdef"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_worktree_file",
        valid_args: r#"{"worktree": {"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "worktree": "0123456789abcdef"}, "path": "src/main.rs"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "rename_code_entry",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "path": "src/main.rs", "name": "lib.rs"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "rename_column",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "name": "Doing"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "resize_terminal",
        valid_args: r#"{"id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ef0", "columns": 80, "rows": 24}"#,
        fails_with: Some("terminal.not-found"),
    },
    Command {
        name: "restart_app",
        valid_args: r#"{}"#,
        fails_with: Some("update.nothing"),
    },
    Command {
        name: "rollback_files",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "paths": ["src/main.rs"]}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "save_attachment",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "ticketId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f40"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "place_page",
        valid_args: r#"{"place": null}"#,
        fails_with: None,
    },
    Command {
        name: "run_page",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "revision": 1, "isLight": true, "project": null, "place": {"x": 0, "y": 40, "width": 600, "height": 400}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "stop_page",
        valid_args: "{}",
        fails_with: None,
    },
    Command {
        name: "print_copy",
        valid_args: "{}",
        fails_with: None,
    },
    Command {
        name: "save_copy",
        valid_args: r#"{"title": "Raft", "copy": {"kind": "page", "workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "project": null}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "save_extension",
        valid_args: "{}",
        fails_with: None,
    },
    Command {
        name: "list_tours_of_pull_request",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_viewed_files",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "mark_file_viewed",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7, "path": "src/pay.ts", "isViewed": true}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "send_answer",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7, "comment": 9, "text": "Yes"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "send_review",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7, "head": "9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b", "verdict": "comment"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "sort_folder",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "start_pull_request",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "into": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "start_sprint",
        valid_args: r#"{"tracker": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00"}, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10", "revision": 1, "details": {"goal": "Pay", "days": {"first": "2027-01-04", "last": "2027-01-17"}}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "switch_branch",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "name": "faster"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "tell_windows",
        valid_args: r#"{}"#,
        fails_with: None,
    },
    Command {
        name: "turn_agent_access",
        valid_args: r#"{"isOn": false}"#,
        fails_with: None,
    },
    Command {
        name: "undo_change",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "id": 1}"#,
        fails_with: Some("change.not-found"),
    },
    Command {
        name: "unlink_codebase",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "unlink_items",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0", "otherId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb1"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "watch_agents",
        valid_args: r#"{"version": 0}"#,
        fails_with: None,
    },
    Command {
        name: "watch_window",
        valid_args: r#"{"version": 0}"#,
        fails_with: None,
    },
    Command {
        name: "write_code_file",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "path": "src/main.rs", "stamp": "", "text": "fn main() {}"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "write_log",
        valid_args: r#"{"level": "info", "message": "The view opened"}"#,
        fails_with: None,
    },
    Command {
        name: "write_review_summary",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "number": 7, "revision": 0, "summary": "Nice"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "write_terminal",
        valid_args: r#"{"id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ef0", "text": "ls"}"#,
        fails_with: Some("terminal.not-found"),
    },
    Command {
        name: "copy_linked_entry",
        valid_args: r#"{"project": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f"}, "from": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0", "path": "Plan.pdf", "to": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0", "into": "2027"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_apps_of_linked_file",
        valid_args: r#"{"folder": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "path": "Plan.pdf"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "look_at_linked_file",
        valid_args: r#"{"folder": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "path": "Plan.pdf"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "open_linked_file",
        valid_args: r#"{"folder": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "path": "Plan.pdf", "app": "com.apple.Preview"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "read_linked_image",
        valid_args: r#"{"folder": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "path": "Plan.pdf"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "link_chosen_codebase",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "link_chosen_folder",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "link_folder",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_linked_folders",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "move_linked_entry",
        valid_args: r#"{"project": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f"}, "from": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0", "path": "Plan.pdf", "to": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0", "into": "2027"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "unlink_folder",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}"#,
        fails_with: Some("workspace.not-found"),
    },
];
