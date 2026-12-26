use rover_core::config::Config;
use rover_core::logging::{Masker, PageLimit, Secrets};
use rover_core::projects::Projects;
use tauri::{Manager, Runtime};

const CONFIGURATION: &str = include_str!("../config/local.json");

pub mod commands;
pub mod logging;
pub mod window;
mod window_state;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let config = Config::load(CONFIGURATION).unwrap_or_else(|error| {
        eprintln!("Rover cannot start. {error}");
        std::process::exit(1);
    });

    tauri::Builder::default()
        .manage(PageLimit::default())
        .plugin(window_state::plugin(&config))
        .invoke_handler(commands::handler())
        .setup(move |app| {
            let masker = Masker::new(app.path().home_dir().ok().as_deref(), Secrets::default());
            let log_folder = config.data_folder(&app.path().app_log_dir()?);
            logging::install(
                app.handle(),
                log_folder,
                config.environment.log_level,
                masker,
            );
            let folder = config.data_folder(&app.path().app_data_dir()?);
            app.manage(Projects::new(&folder));
            window::create(app.handle())?;
            Ok(())
        })
        .run(context())
        .expect("error while running tauri application");
}

/// The configuration Tauri merged at build time from `tauri.conf.json` and the platform's own file, with the
/// capabilities.
pub fn context<R: Runtime>() -> tauri::Context<R> {
    tauri::generate_context!()
}

#[cfg(test)]
mod tests {
    use rover_core::config::Configuration;

    use super::CONFIGURATION;

    #[test]
    fn should_build_with_the_local_configuration() {
        let configuration =
            Configuration::parse(CONFIGURATION).expect("the configuration is valid");

        assert_eq!(configuration.name, "local");
    }
}
