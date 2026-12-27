/// Every command of the app, by name. Listing them makes each one callable only from a window whose capability grants
/// it; a command left out of this list can be called from no window.
const COMMANDS: &[&str] = &[
    "change_folder",
    "change_item",
    "change_project",
    "change_reminder",
    "change_workspace",
    "close_terminal",
    "create_folder",
    "create_item",
    "create_project",
    "create_reminder",
    "create_workspace",
    "delete_folder",
    "delete_item",
    "delete_project",
    "delete_reminder",
    "is_terminal_busy",
    "link_codebase",
    "link_items",
    "list_code_folders",
    "list_codebases",
    "list_folders",
    "list_items",
    "list_projects",
    "list_recent_items",
    "list_reminders",
    "list_workspaces",
    "move_folder",
    "move_item",
    "open_terminal",
    "read_code_file",
    "read_item",
    "read_last_saved",
    "read_terminal",
    "resize_terminal",
    "sort_folder",
    "unlink_codebase",
    "unlink_items",
    "write_code_file",
    "write_log",
    "write_terminal",
];

fn main() {
    let manifest = tauri_build::AppManifest::new().commands(COMMANDS);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("Tauri's build step failed");
}
