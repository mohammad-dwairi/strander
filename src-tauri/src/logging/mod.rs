//! The app's log: a rotating file of JSON lines, each masked before it is written. The log plugin is used for its
//! logger only, so its command for the page is never registered.

use std::path::PathBuf;

use log::LevelFilter;
use strander_core::foundation::config::LogLevel;
use strander_core::foundation::logging::{LimitedLog, Masker, line};
use tauri::{AppHandle, Runtime};
use tauri_plugin_log::{Builder, RotationStrategy, Target, TargetKind};

/// The size a log file may reach before it is rotated, in bytes.
const FILE_SIZE: u128 = 5_000_000;
/// The rotated files kept beside the one being written, so the log is five files at most.
const ROTATED_FILES_KEPT: usize = 4;

/// The log plugin, writing to a file in `folder`, at `level` and above, with every line masked by `masker`. It limits
/// no lines: [`install`] does. What asks a site for a preview would write its address, which a person wrote, so it writes nothing.
pub fn builder(folder: PathBuf, level: LogLevel, masker: Masker) -> Builder {
    let file = TargetKind::Folder {
        path: folder,
        file_name: None,
    };
    Builder::new()
        .targets([Target::new(file)])
        .max_file_size(FILE_SIZE)
        .rotation_strategy(RotationStrategy::KeepSome(ROTATED_FILES_KEPT))
        .level(level)
        .level_for("ureq", LevelFilter::Off)
        .level_for("ureq_proto", LevelFilter::Off)
        .level_for("rustls", LevelFilter::Off)
        .level_for("rustls_platform_verifier", LevelFilter::Off)
        .format(move |out, message, record| {
            let line = line(
                &masker,
                record.level(),
                record.target(),
                &message.to_string(),
            );
            out.finish(format_args!("{line}"));
        })
}

/// Installs the log as the process's logger, with a limit on the lines of the core. When the log cannot be opened, the
/// app goes on without it and says so once on standard error, so a log folder that cannot be written never stops the
/// app.
pub fn install<R: Runtime>(app: &AppHandle<R>, folder: PathBuf, level: LogLevel, masker: Masker) {
    let installed = builder(folder, level, masker)
        .split(app)
        .map_err(|error| error.to_string())
        .and_then(|(_, level, logger)| {
            tauri_plugin_log::attach_logger(level, Box::new(LimitedLog::new(logger)))
                .map_err(|error| error.to_string())
        });
    if let Err(error) = installed {
        eprintln!("Strander runs without its log file: {error}");
    }
}
