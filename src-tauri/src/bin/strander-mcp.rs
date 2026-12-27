//! The program beside the app that an AI app starts, to reach the open Strander. All of it is in `strander_mcp`.

use std::process::ExitCode;

const CONFIGURATION: &str = include_str!("../../config/local.json");

fn main() -> ExitCode {
    match strander_mcp::run(CONFIGURATION) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("{error}");
            ExitCode::FAILURE
        }
    }
}
