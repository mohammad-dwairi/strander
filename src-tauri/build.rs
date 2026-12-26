/// Every command of the app, by name. Listing them makes each one callable only from a window whose capability grants
/// it; a command left out of this list can be called from no window.
const COMMANDS: &[&str] = &[
    "change_project",
    "create_project",
    "delete_project",
    "list_projects",
    "write_log",
];

fn main() {
    let manifest = tauri_build::AppManifest::new().commands(COMMANDS);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("Tauri's build step failed");
}
