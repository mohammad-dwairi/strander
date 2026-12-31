//! Asks macOS which apps there are.

use std::path::Path;

use objc2::rc::autoreleasepool;
use objc2_app_kit::NSWorkspace;
use objc2_foundation::{NSBundle, NSString, NSURL};
use objc2_uniform_type_identifiers::UTType;

use super::{AppsOfFile, InstalledApp};

/// The apps that open plain text, and those of `known` that are installed: an IDE does not always say that it opens text. None
/// of them is a browser, which would run what is in a page.
pub(super) fn apps<'a>(known: impl Iterator<Item = &'a &'a str>) -> Vec<InstalledApp> {
    autoreleasepool(|_| {
        let system = NSWorkspace::sharedWorkspace();
        let mut found = Vec::new();
        if let Some(text) = UTType::typeWithIdentifier(&NSString::from_str("public.plain-text")) {
            let browsers = browsers(&system);
            let editors = system.URLsForApplicationsToOpenContentType(&text).to_vec();
            found.extend(
                (editors.iter())
                    .filter_map(|app| app_at(app))
                    .filter(|app| !browsers.contains(app)),
            );
        }
        found.extend(known.filter_map(|id| {
            app_at(&*system.URLForApplicationWithBundleIdentifier(&NSString::from_str(id))?)
        }));
        found
    })
}

/// The apps that the Finder opens `file` in, without the browsers.
pub(super) fn apps_for(file: &Path) -> AppsOfFile {
    let Some(file) = file.to_str() else {
        return AppsOfFile::default();
    };
    autoreleasepool(|_| {
        let system = NSWorkspace::sharedWorkspace();
        let place = NSURL::fileURLWithPath(&NSString::from_str(file));
        let browsers = browsers(&system);
        let own = system.URLForApplicationToOpenURL(&place);
        let all = system.URLsForApplicationsToOpenURL(&place).to_vec();
        AppsOfFile {
            own: (own.and_then(|app| app_at(&app))).filter(|app| !browsers.contains(app)),
            all: (all.iter())
                .filter_map(|app| app_at(app))
                .filter(|app| !browsers.contains(app))
                .collect(),
        }
    })
}

/// Whether macOS takes `file` for something that runs, by its ending.
pub(super) fn runs(file: &Path) -> bool {
    let Some(ending) = file.extension().and_then(|ending| ending.to_str()) else {
        return false;
    };
    autoreleasepool(|_| {
        let kind = UTType::typeWithFilenameExtension(&NSString::from_str(ending));
        let that_run = ["public.executable", "public.script", "public.disk-image"];
        kind.is_some_and(|kind| {
            (that_run.iter())
                .filter_map(|id| UTType::typeWithIdentifier(&NSString::from_str(id)))
                .any(|one| kind.conformsToType(&one))
        })
    })
}

fn browsers(system: &NSWorkspace) -> Vec<InstalledApp> {
    let page = NSURL::URLWithString(&NSString::from_str("https://example.com"));
    page.map(|page| system.URLsForApplicationsToOpenURL(&page).to_vec())
        .unwrap_or_default()
        .iter()
        .filter_map(|app| app_at(app))
        .collect()
}

fn app_at(place: &NSURL) -> Option<InstalledApp> {
    let id = NSBundle::bundleWithURL(place)?.bundleIdentifier()?;
    // As the Finder shows it: without the ending of a folder that is an app.
    let name = place.lastPathComponent()?.to_string();
    Some(InstalledApp {
        id: id.to_string(),
        name: name.strip_suffix(".app").unwrap_or(&name).to_owned(),
    })
}
