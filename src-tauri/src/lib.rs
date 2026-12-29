#[cfg(not(feature = "e2e"))]
use std::path::{Path, PathBuf};
use std::sync::Arc;

use strander_agents::{Agents, Helper};
use strander_core::foundation::config::Config;
use strander_core::foundation::logging::{Masker, PageLimit, Secrets};
use strander_core::records::Records;
use strander_core::terminals::Terminals;
use tauri::{Manager, Runtime};

#[cfg(feature = "e2e")]
use e2e::{github, stand_in as manage_system};
#[cfg(not(feature = "e2e"))]
use {
    notifications::Notifications,
    strander_core::code::github::GitHub,
    strander_core::web_pages::WebPages,
    system::dialogs::{Files, FolderChoice},
    system::open::{Apps, Browser, FileOpener},
    system::trash::Trash,
};

#[cfg(all(feature = "e2e", not(debug_assertions)))]
compile_error!(
    "the `e2e` feature drives the window from a local port; it is for debug builds only"
);

/// The identifier of the app while it was called Rover, which is the name of its data folder.
const FORMER_IDENTIFIER: &str = "io.dwairi.rover";
const CONFIGURATION: &str = include_str!("../config/local.json");

pub mod commands;
#[cfg(feature = "e2e")]
mod e2e;
mod html_pages;
pub mod logging;
mod no_network;
pub mod notifications;
pub mod system;
pub mod window;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let config = Config::load(CONFIGURATION).unwrap_or_else(|error| {
        eprintln!("Strander cannot start. {error}");
        std::process::exit(1);
    });

    let builder = tauri::Builder::default()
        .manage(PageLimit::default())
        .plugin(window::position::plugin(&config));

    #[cfg(target_os = "macos")]
    let builder = builder
        .menu(window::menu::of_mac)
        .on_menu_event(|app, event| window::menu::on_event(app, &event));

    // Starts a WebDriver server on 127.0.0.1 only when the app is launched with `TAURI_WEBDRIVER_PORT`, as the tests
    // in `e2e/` do.
    #[cfg(feature = "e2e")]
    let builder = builder.plugin(tauri_plugin_wdio_webdriver::init());

    let app = html_pages::serve(builder)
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
            let app_data = app.path().app_data_dir()?;
            let former = app_data.with_file_name(FORMER_IDENTIFIER);
            let data_folder = config.data_folder(&app_data);
            let records = Records::new_or_from(&data_folder, &config.data_folder(&former));
            let agents = Agents::new(
                records.clone(),
                github(),
                &data_folder,
                helper(&config, &app.config().identifier)?,
            );
            app.manage(records);
            app.manage(agents.clone());
            tauri::async_runtime::spawn(async move { agents.start().await });
            app.manage(Arc::new(Terminals::new(
                &app.path().home_dir()?,
                config.environment.has_locale,
            )));
            app.manage(github());
            let own = vec![app_data, former, app.path().app_log_dir()?];
            manage_system(app.handle(), app.path().home_dir()?, own, &data_folder);
            window::open_all(app.handle(), &data_folder)?;
            notifications::start(app.handle());
            Ok(())
        })
        .build(context())
        .expect("error while running tauri application");
    #[cfg(target_os = "macos")]
    window::closing::quit::ask_before(app.handle());
    app.run(|_app, _event| {
        // A click on the icon in the Dock, or another start of an app that runs.
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Reopen { .. } = _event {
            window::closing::last_window::bring_back(_app);
        }
    });
}

/// Hands the app what it asks of the system. `own` has the folders of Strander's own files, which no codebase can be in.
#[cfg(not(feature = "e2e"))]
fn manage_system<R: Runtime>(
    app: &tauri::AppHandle<R>,
    home: PathBuf,
    own: Vec<PathBuf>,
    data_folder: &Path,
) {
    app.manage(FolderChoice::of_system(home, own, app));
    app.manage(Files::of_system(app));
    app.manage(FileOpener::of_system());
    app.manage(Browser::of_system());
    app.manage(WebPages::of_web());
    app.manage(Apps::of_system());
    app.manage(Trash::of_system());
    app.manage(Notifications::of_system(data_folder, app));
}

/// The person's own `gh`.
#[cfg(not(feature = "e2e"))]
fn github() -> GitHub {
    GitHub::default()
}

/// The program `strander-mcp` beside this one.
fn helper(config: &Config, identifier: &str) -> std::io::Result<Helper> {
    let name = format!("strander-mcp{}", std::env::consts::EXE_SUFFIX);
    let path = std::env::current_exe()?.with_file_name(name);
    let profile = config.environment.profile.as_ref();
    let profile = profile.map(|profile| profile.as_str().to_owned());
    Ok(Helper::new(
        path.to_string_lossy().into_owned(),
        profile,
        identifier,
    ))
}

/// The configuration Tauri merged at build time from `tauri.conf.json` and the platform's own file, with the
/// capabilities.
pub fn context<R: Runtime>() -> tauri::Context<R> {
    tauri::generate_context!()
}

#[cfg(test)]
mod tests {
    use strander_core::foundation::config::Configuration;

    use super::CONFIGURATION;

    #[test]
    fn should_build_with_the_local_configuration() {
        let configuration =
            Configuration::parse(CONFIGURATION).expect("the configuration is valid");

        assert_eq!(configuration.name, "local");
    }
}
