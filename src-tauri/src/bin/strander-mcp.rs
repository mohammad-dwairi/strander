//! The program beside the app that an AI app starts, to reach the open Strander. All of it is in `strander_mcp`.

use std::process::ExitCode;

const CONFIGURATION: &str = include_str!("../../config/local.json");
/// What the app is built with: its own file, and before that what a build puts over it with `--config`, which Tauri hands on
/// to the compiler under this name.
const APPS: [Option<&str>; 2] = [
    option_env!("TAURI_CONFIG"),
    Some(include_str!("../../tauri.conf.json")),
];

/// The identifier of the app that this program is built with, which is the name of its data folder.
fn identifier() -> Option<String> {
    APPS.into_iter().flatten().find_map(|text| {
        let config: serde_json::Value = serde_json::from_str(text).ok()?;
        Some(config.get("identifier")?.as_str()?.to_owned())
    })
}

fn main() -> ExitCode {
    let Some(identifier) = identifier() else {
        eprintln!("This program was built without the app that it belongs to.");
        return ExitCode::FAILURE;
    };
    match strander_mcp::run(CONFIGURATION, &identifier) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("{error}");
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use super::identifier;

    #[test]
    fn should_look_in_the_data_folder_of_the_app() {
        let app = strander_lib::context::<tauri::test::MockRuntime>();

        assert_eq!(identifier().as_ref(), Some(&app.config().identifier));
    }
}
