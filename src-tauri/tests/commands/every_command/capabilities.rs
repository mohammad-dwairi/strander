//! Each window's capability, read from its file: Tauri's own permissions are granted one by one, never through a
//! default set, and no capability lets a remote page call the core.
use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

use serde_json::Value;

const DRAG: &str = "core:window:allow-start-dragging";
const CLOSE: &str = "core:window:allow-close";
const IS_FULL: &str = "core:window:allow-is-fullscreen";
const SET_FULL: &str = "core:window:allow-set-fullscreen";
const ZOOM: &str = "core:window:allow-internal-toggle-maximize";

/// Every capability file, by the first window it names, with all it grants. The windows that a person opens beside that one
/// have the same.
const CAPABILITIES: &[(&str, &[&str])] = &[(
    "main",
    &[
        DRAG,
        CLOSE,
        IS_FULL,
        SET_FULL,
        ZOOM,
        "allow-add-comment",
        "allow-add-criterion",
        "allow-add-review-comment",
        "allow-allow-pull-requests",
        "allow-allow-worktrees",
        "allow-answer-agent",
        "allow-answer-document-comment",
        "allow-arrange-ticket",
        "allow-attach-files",
        "allow-change-pinned-note",
        "allow-change-comment",
        "allow-change-criterion",
        "allow-change-folder",
        "allow-change-item",
        "allow-change-project",
        "allow-ask-question",
        "allow-change-question",
        "allow-close-document-comment",
        "allow-comment-on-document",
        "allow-decide-question",
        "allow-delete-document-comment",
        "allow-delete-question",
        "allow-go-back-to-version",
        "allow-list-document-comments",
        "allow-list-questions",
        "allow-list-versions",
        "allow-note-answers-seen",
        "allow-note-versions-seen",
        "allow-read-version",
        "allow-reopen-question",
        "allow-change-reminder",
        "allow-change-review-comment",
        "allow-change-sprint",
        "allow-change-ticket",
        "allow-change-tracker",
        "allow-change-workspace",
        "allow-check-code-files",
        "allow-check-update",
        "allow-choose-notifications",
        "allow-close-terminal",
        "allow-commit-files",
        "allow-copy-linked-entry",
        "allow-create-pinned-note",
        "allow-create-branch",
        "allow-create-code-entry",
        "allow-create-folder",
        "allow-create-item",
        "allow-create-project",
        "allow-create-pull-request",
        "allow-create-reminder",
        "allow-create-sprint",
        "allow-create-ticket",
        "allow-create-tracker",
        "allow-create-workspace",
        "allow-decide-agent",
        "allow-delete-pinned-note",
        "allow-delete-attachment",
        "allow-delete-code-entry",
        "allow-delete-comment",
        "allow-delete-criterion",
        "allow-delete-folder",
        "allow-delete-item",
        "allow-delete-project",
        "allow-delete-reminder",
        "allow-delete-review-comment",
        "allow-delete-sprint",
        "allow-delete-ticket",
        "allow-delete-tracker",
        "allow-dismiss-agent",
        "allow-end-window",
        "allow-fetch-commits",
        "allow-find-code-files",
        "allow-find-code-lines",
        "allow-find-pull-requests",
        "allow-find-records",
        "allow-find-window",
        "allow-finish-sprint",
        "allow-forget-agent",
        "allow-go-to-terminal",
        "allow-import-page",
        "allow-install-update",
        "allow-link-chosen-codebase",
        "allow-link-chosen-folder",
        "allow-link-codebase",
        "allow-link-folder",
        "allow-link-items",
        "allow-link-pull-request",
        "allow-link-ticket",
        "allow-list-activity",
        "allow-list-activity-during",
        "allow-list-linked-folders",
        "allow-list-pinned-notes",
        "allow-list-apps",
        "allow-list-apps-of-linked-file",
        "allow-list-branches",
        "allow-list-code-folders",
        "allow-list-codebases",
        "allow-list-commits",
        "allow-list-folders",
        "allow-list-items",
        "allow-list-linked-tickets",
        "allow-list-pins",
        "allow-list-projects",
        "allow-list-pull-request-files",
        "allow-list-pull-requests",
        "allow-list-pull-requests-by-number",
        "allow-list-recent-items",
        "allow-list-reminders",
        "allow-list-running-programs",
        "allow-list-tickets-of-pull-request",
        "allow-list-tours-of-pull-request",
        "allow-list-trackers",
        "allow-list-viewed-files",
        "allow-list-workspaces",
        "allow-list-worktrees",
        "allow-look-at-linked-file",
        "allow-look-up-record",
        "allow-mark-file-viewed",
        "allow-move-elsewhere",
        "allow-move-folder",
        "allow-move-item",
        "allow-move-linked-entry",
        "allow-note-open",
        "allow-note-window",
        "allow-open-attachment",
        "allow-open-code-file",
        "allow-open-extension",
        "allow-open-new-to-ai",
        "allow-open-to-ai",
        "allow-open-gh-page",
        "allow-open-linked-file",
        "allow-open-on-github",
        "allow-open-terminal",
        "allow-open-web-page",
        "allow-open-window",
        "allow-place-page",
        "allow-print-copy",
        "allow-pull-commits",
        "allow-push-commits",
        "allow-read-ai-access",
        "allow-read-blame",
        "allow-read-board",
        "allow-read-change",
        "allow-read-code-file",
        "allow-read-commit",
        "allow-read-commit-file",
        "allow-read-committed-file",
        "allow-read-git-state",
        "allow-read-item",
        "allow-read-last-saved",
        "allow-read-linked-image",
        "allow-read-notifications",
        "allow-read-pull-request",
        "allow-read-pull-request-commit",
        "allow-read-pull-request-file",
        "allow-read-pull-request-image",
        "allow-read-pulse",
        "allow-read-review",
        "allow-read-terminal",
        "allow-read-ticket",
        "allow-read-update",
        "allow-read-worktree",
        "allow-read-worktree-file",
        "allow-rename-code-entry",
        "allow-rename-column",
        "allow-resize-terminal",
        "allow-restart-app",
        "allow-rollback-files",
        "allow-run-page",
        "allow-save-attachment",
        "allow-save-copy",
        "allow-save-extension",
        "allow-save-version",
        "allow-send-answer",
        "allow-send-review",
        "allow-set-pin",
        "allow-sort-folder",
        "allow-start-pull-request",
        "allow-start-sprint",
        "allow-stop-page",
        "allow-switch-branch",
        "allow-tell-windows",
        "allow-turn-agent-access",
        "allow-undo-change",
        "allow-unlink-codebase",
        "allow-unlink-folder",
        "allow-unlink-items",
        "allow-unlink-pull-request",
        "allow-watch-agents",
        "allow-watch-window",
        "allow-write-code-file",
        "allow-write-log",
        "allow-write-review-summary",
        "allow-write-terminal",
    ],
)];

fn capabilities() -> BTreeMap<String, Value> {
    let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("capabilities");
    fs::read_dir(folder)
        .unwrap()
        .map(|entry| {
            let path = entry.unwrap().path();
            let text = fs::read_to_string(&path).unwrap();
            let name = path.file_stem().unwrap().to_str().unwrap().to_owned();
            (name, serde_json::from_str(&text).unwrap())
        })
        .collect()
}

#[test]
fn should_grant_each_window_exactly_its_permissions_to_its_own_page_only() {
    let capabilities = capabilities();

    let expected: Vec<_> = CAPABILITIES.iter().map(|(window, _)| *window).collect();
    assert_eq!(capabilities.keys().collect::<Vec<_>>(), expected);
    for (window, permissions) in CAPABILITIES {
        let capability = &capabilities[*window];
        assert_eq!(
            capability["windows"],
            serde_json::json!([window, "window-*"]),
            "{window}"
        );
        assert_eq!(
            capability["permissions"],
            serde_json::json!(permissions),
            "{window}"
        );
        assert!(
            capability.get("remote").is_none(),
            "{window} lets a remote page call the core"
        );
        assert!(
            capability.get("webviews").is_none(),
            "{window} names webviews"
        );
    }
}
