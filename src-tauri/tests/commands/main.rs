//! Tests of the commands through Tauri's own message path, with the app's real handler, manifest and capability.

mod access;
mod agents;
mod agents_in_step;
mod announcements;
mod arguments;
mod attachments;
mod capabilities;
mod codebases;
mod command_list;
mod error;
mod folders;
mod git;
mod github;
mod items;
mod logging;
mod notifications;
mod pins;
mod projects;
mod reminders;
mod terminals;
mod trackers;
mod windows;
mod workspaces;

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, LazyLock, OnceLock};

use serde_json::Value;
use strander_agents::{Agents, Helper};
use strander_core::config::LogLevel;
use strander_core::github::GitHub;
use strander_core::logging::{Masker, PageLimit, Secrets};
use strander_core::records::Records;
use strander_core::terminals::Terminals;
use strander_lib::apps::{Apps, InstalledApp};
use strander_lib::files::Files;
use strander_lib::folder_choice::FolderChoice;
use strander_lib::notifications::{Drawn, NotificationStanding, Notifications};
use strander_lib::trash::Trash;
use strander_lib::web::Browser;
use strander_lib::window;
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder};
use tauri::webview::InvokeRequest;
use tauri::{App, Manager, WebviewWindow};

/// A command, and arguments it accepts.
struct Command {
    name: &'static str,
    valid_args: &'static str,
    /// The code of the error it answers those with in [`app`], which has no workspace; `None` when it succeeds.
    fails_with: Option<&'static str>,
}

/// Every command of the app.
const COMMANDS: &[Command] = &[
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
        name: "allow_personal",
        valid_args: r#"{"app": "Claude Code", "usesPersonal": true}"#,
        fails_with: None,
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
        name: "change_announcement",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": null, "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "revision": 1, "details":
            {"title": "Code freeze", "text": "Only fixes"}}"#,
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
        name: "change_item",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0", "revision": 1, "details":
            {"title": "Raft in one page", "content": {"kind": "document", "text": "One leader"}}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_project",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "revision": 1, "details":
            {"name": "Checkout speed", "description": "Checkout answers in under 400 ms"}, "colour": "blue"}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "change_reminder",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "revision": 1, "details":
            {"text": "Ask Lena", "day": "2027-01-11"}, "isDone": true}"#,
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
        name: "create_announcement",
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
            {"title": "Raft in one page", "content": {"kind": "document", "text": "One leader"}}}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "create_project",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "details":
            {"name": "Checkout speed", "description": "Checkout answers in under 400 ms"}}"#,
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
            {"text": "Ask Lena", "day": "2027-01-11"}}"#,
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
        valid_args: r#"{"app": "Claude Code", "isAllowed": true, "usesPersonal": false}"#,
        fails_with: None,
    },
    Command {
        name: "delete_announcement",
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
        name: "import_page",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0", "folderId": null}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "is_terminal_busy",
        valid_args: r#"{"id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ef0"}"#,
        fails_with: None,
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
        name: "list_announcements",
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
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "most": 100}"#,
        fails_with: Some("workspace.not-found"),
    },
    Command {
        name: "list_reminders",
        valid_args: r#"{"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00"}"#,
        fails_with: Some("workspace.not-found"),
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
        name: "open_terminal",
        valid_args: r#"{"id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ef0", "columns": 80, "rows": 24, "codebase": null}"#,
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
        name: "read_pull_request_file",
        valid_args: r#"{"codebase": {"workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00", "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0"}, "base": "4f1c2ab84f1c2ab84f1c2ab84f1c2ab84f1c2ab8", "head": "9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b", "path": "src/pay.ts", "pathBefore": null}"#,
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
];

/// The home folder the log writes as `~`.
const HOME: &str = "/Users/someone";

/// The secrets the log masks.
static SECRETS: LazyLock<Secrets> = LazyLock::new(Secrets::default);

/// The folder of the process's log: the app's log, at `debug`, installed once for all the tests here.
fn log_folder() -> &'static Path {
    static FOLDER: OnceLock<tempfile::TempDir> = OnceLock::new();
    FOLDER
        .get_or_init(|| {
            let folder = tempfile::tempdir().unwrap();
            let app = mock_builder()
                .build(strander_lib::context())
                .expect("the app builds");
            let masker = Masker::new(Some(Path::new(HOME)), SECRETS.clone());
            let (_, level, logger) = strander_lib::logging::builder(
                folder.path().to_path_buf(),
                LogLevel::Debug,
                masker,
            )
            .split(app.handle())
            .expect("the log opens");
            tauri_plugin_log::attach_logger(level, logger).expect("no other logger is installed");
            folder
        })
        .path()
}

/// Every line of the process's log so far, read as JSON.
fn logged() -> Vec<Value> {
    fs::read_dir(log_folder())
        .unwrap()
        .flat_map(|entry| {
            fs::read_to_string(entry.unwrap().path())
                .unwrap()
                .lines()
                .map(str::to_owned)
                .collect::<Vec<_>>()
        })
        .map(|line| serde_json::from_str(&line).expect("each line is JSON"))
        .collect()
}

/// The app with its files in `folder`, writing to the process's log. Its person chooses nothing in any dialog.
fn app(folder: &Path) -> App<MockRuntime> {
    app_choosing(folder, None)
}

/// The app of a person who chooses the folder `chosen` whenever they are asked for one.
fn app_choosing(folder: &Path, chosen: Option<PathBuf>) -> App<MockRuntime> {
    app_with(folder, chosen, files_chosen(vec![], None))
}

/// The dialogs for files of a person who always chooses `files`, and `place` for a copy. The apps of their system open what
/// has the word "opens" in it.
fn files_chosen(files: Vec<PathBuf>, place: Option<PathBuf>) -> Files {
    Files::new(
        move |_| Box::pin(std::future::ready(files.clone())),
        move |name| Box::pin(std::future::ready(place.as_ref().map(|at| at.join(name)))),
        |file| Ok(fs::read_to_string(file)?.contains("opens")),
    )
}

/// A browser that writes down in `folder` what it is told to open.
fn browser_in(folder: &Path) -> Browser {
    let opened = folder.join("opened");
    Browser::new(move |address| fs::write(&opened, address).map(|()| true))
}

/// Two apps, of which one runs what it opens. What they are told to open is written down in `folder`.
fn apps_in(folder: &Path) -> Apps {
    let opened = folder.join("opened-in-app");
    let app = |id: &str, name: &str| InstalledApp {
        id: id.to_owned(),
        name: name.to_owned(),
    };
    Apps::new(
        move || {
            vec![
                app("com.apple.Terminal", "Terminal"),
                app("dev.zed.Zed", "Zed"),
            ]
        },
        move |id, file, line| {
            fs::write(&opened, format!("{id} {}:{line}", file.display())).map(|()| true)
        },
    )
}

/// Stands for the Trash: what is deleted goes beside the codebase, under another name.
fn into_trash(path: &Path) -> std::io::Result<()> {
    if path.ends_with("kept") {
        return Err(std::io::ErrorKind::Unsupported.into());
    }
    let codebase = path.parent().unwrap();
    fs::rename(path, codebase.with_file_name("trashed"))
}

fn app_with(folder: &Path, chosen: Option<PathBuf>, files: Files) -> App<MockRuntime> {
    log_folder();
    let records = Records::new(folder);
    let drawn = Drawn::new(NotificationStanding::Undecided);
    let helper = Helper::new(
        "/Applications/Strander.app/Contents/MacOS/strander-mcp".into(),
        None,
        "io.dwairi.strander",
    );
    mock_builder()
        .manage(PageLimit::default())
        .manage(DataFolder(folder.into()))
        .manage(Agents::new(
            records.clone(),
            GitHub::with(folder.join("gh")),
            folder,
            helper,
        ))
        .manage(records)
        .manage(Notifications::new(folder, drawn.clone()))
        .manage(drawn)
        .manage(Arc::new(Terminals::new(folder, false)))
        .manage(FolderChoice::new(
            HOME.into(),
            vec![folder.into()],
            move || Box::pin(std::future::ready(chosen.clone())),
        ))
        .manage(files)
        .manage(GitHub::with(folder.join("gh")))
        .manage(browser_in(folder))
        .manage(apps_in(folder))
        .manage(Trash::new(into_trash))
        .invoke_handler(strander_lib::commands::handler())
        .build(strander_lib::context())
        .expect("the app builds")
}

struct DataFolder(PathBuf);

fn open(app: &App<MockRuntime>) -> WebviewWindow<MockRuntime> {
    window::open_all(app.handle(), &app.state::<DataFolder>().0).expect("the window opens");
    app.get_webview_window("main")
        .expect("it is the first window")
}

/// Calls `command` with `body` as the bundled page in `window` does.
fn call(window: &WebviewWindow<MockRuntime>, command: &str, body: Value) -> Result<Value, Value> {
    let request = InvokeRequest {
        cmd: command.into(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: "tauri://localhost".parse().unwrap(),
        body: InvokeBody::Json(body),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.into(),
    };
    get_ipc_response(window, request).map(|reply| reply.deserialize().expect("the reply is JSON"))
}

/// Whether Tauri refused the call because no capability of the window grants it.
fn is_refused(reply: &Result<Value, Value>) -> bool {
    matches!(reply, Err(Value::String(message)) if message.contains("not allowed"))
}

/// The id of Personal, which is there from the start.
fn personal(window: &WebviewWindow<MockRuntime>) -> Value {
    call(window, "list_workspaces", serde_json::json!({ "args": {} })).unwrap()[0]["id"].clone()
}
