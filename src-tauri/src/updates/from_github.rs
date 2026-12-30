//! The releases of Strander on GitHub. Tauri's updater downloads one, and installs it only with the signature of the key in
//! `tauri.conf.json`, which also says of which version it is: an answer that calls an older one new is refused.

use std::time::Duration;

use tauri::{AppHandle, Runtime, Url};
use tauri_plugin_updater::{Error, Update, UpdaterExt};

use super::{Progress, Release, UpdateError, Updates};

/// Where every file of a release is.
const RELEASES: &str = "https://github.com/mohammad-dwairi/strander/releases/download/";

/// The field of `latest.json` with the version of the database, which `scripts/latest-json.ts` writes.
const DATABASE: &str = "database";

/// How long GitHub has for the answer whether there is a newer version.
const LONGEST_LOOK: Duration = Duration::from_secs(30);

/// How long a download can stand still.
const LONGEST_SILENCE: Duration = Duration::from_secs(60);

/// Tauri's updater. The page is granted none of its commands.
pub fn plugin<R: Runtime>() -> impl tauri::plugin::Plugin<R> {
    tauri_plugin_updater::Builder::new().build()
}

impl Updates {
    pub fn from_github<R: Runtime>(app: &AppHandle<R>) -> Self {
        let current = app.package_info().version.to_string();
        let app = app.clone();
        Self::new(current, move || Box::pin(look(app.clone())))
    }
}

async fn look<R: Runtime>(app: AppHandle<R>) -> Result<Option<Release>, UpdateError> {
    let updater = app
        .updater_builder()
        .timeout(LONGEST_LOOK)
        .configure_client(|client| client.read_timeout(LONGEST_SILENCE))
        .build()
        .map_err(refuse)?;
    let Some(update) = updater.check().await.map_err(refuse)? else {
        return Ok(None);
    };
    let database = update.raw_json[DATABASE].as_i64();
    let Some(database) = database.filter(|_| is_of_release(&update.download_url)) else {
        log::error!("The newest release on GitHub is not described as it should be");
        return Err(UpdateError::Refused);
    };
    Ok(Some(Release::new(
        update.version.clone(),
        update.body.clone().unwrap_or_default(),
        database,
        move |progress| Box::pin(install(update.clone(), progress)),
    )))
}

async fn install(update: Update, progress: Progress) -> Result<(), UpdateError> {
    if !is_in_app() {
        log::error!("Only an app in a folder of its own can be updated");
        return Err(UpdateError::NotInstalled);
    }
    let mut here = 0;
    let bytes = update
        .download(
            |more, all| {
                here += more as u64;
                progress(percent(here, all));
            },
            || {},
        )
        .await
        .map_err(refuse)?;
    // It writes files, and waits when macOS asks the person for their password.
    tauri::async_runtime::spawn_blocking(move || update.install(bytes))
        .await
        .map_err(|_| UpdateError::NotInstalled)?
        .map_err(refuse)
}

/// Whether this program is in an app, which is what the updater replaces. Of any other one it would replace the folder.
pub(super) fn is_in_app() -> bool {
    cfg!(target_os = "macos")
        && std::env::current_exe()
            .is_ok_and(|program| program.to_string_lossy().contains(".app/Contents/MacOS/"))
}

fn is_of_release(address: &Url) -> bool {
    address.as_str().starts_with(RELEASES)
}

fn percent(here: u64, all: Option<u64>) -> u8 {
    let all = all.unwrap_or_default().max(1);
    u8::try_from(here.saturating_mul(100) / all).map_or(100, |percent| percent.min(100))
}

fn refuse(error: Error) -> UpdateError {
    log::error!("The update failed: {error}");
    match error {
        Error::Network(_) | Error::Reqwest(_) | Error::ReleaseNotFound => UpdateError::Unreachable,
        Error::Minisign(_)
        | Error::Base64(_)
        | Error::SignatureUtf8(_)
        | Error::SignedVersionMismatch { .. }
        | Error::MissingSignedVersion
        | Error::Serialization(_)
        | Error::TargetNotFound(_)
        | Error::TargetsNotFound(_) => UpdateError::Refused,
        _ => UpdateError::NotInstalled,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_download_from_the_releases_of_strander_alone() {
        let is_taken = |address: &str| is_of_release(&address.parse().unwrap());

        assert!(is_taken(
            "https://github.com/mohammad-dwairi/strander/releases/download/v0.7.0/Strander.app.tar.gz"
        ));
        for other in [
            "https://github.com/someone/strander/releases/download/v0.7.0/Strander.app.tar.gz",
            "https://github.com/mohammad-dwairi/strander/releases/download/../../../someone/x.tar.gz",
            "http://github.com/mohammad-dwairi/strander/releases/download/v0.7.0/Strander.app.tar.gz",
            "https://github.com.example.com/mohammad-dwairi/strander/releases/download/x",
        ] {
            assert!(!is_taken(other), "{other}");
        }
    }

    #[test]
    fn should_say_how_much_is_here() {
        assert_eq!(percent(0, Some(200)), 0);
        assert_eq!(percent(50, Some(200)), 25);
        assert_eq!(percent(200, Some(200)), 100);
        // GitHub can say no length, or a wrong one.
        assert_eq!(percent(500, Some(200)), 100);
        assert_eq!(percent(500, None), 100);
    }

    #[test]
    fn should_replace_no_folder_of_a_program_that_is_in_no_app() {
        assert!(!is_in_app());
    }
}
