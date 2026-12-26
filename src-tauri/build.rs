/// Every command of the app, by name. Listing them makes each one callable only from a window whose capability grants
/// it; a command left out of this list can be called from no window.
const COMMANDS: &[&str] = &[
    "change_item",
    "change_project",
    "change_workspace",
    "create_item",
    "create_project",
    "create_workspace",
    "delete_item",
    "delete_project",
    "link_items",
    "list_items",
    "list_projects",
    "list_workspaces",
    "read_item",
    "read_last_saved",
    "unlink_items",
    "write_log",
];

fn main() {
    let manifest = tauri_build::AppManifest::new().commands(COMMANDS);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("Tauri's build step failed");
}
