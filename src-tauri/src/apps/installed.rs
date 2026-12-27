//! Asks macOS which apps there are.

use objc2::available;
use objc2::rc::autoreleasepool;
use objc2_app_kit::NSWorkspace;
use objc2_foundation::{NSBundle, NSString, NSURL};
use objc2_uniform_type_identifiers::UTType;

use super::InstalledApp;

/// The apps that open plain text, and those of `known` that are installed: an IDE does not always say that it opens text. None
/// of them is a browser, which would run what is in a page.
pub(super) fn apps<'a>(known: impl Iterator<Item = &'a &'a str>) -> Vec<InstalledApp> {
    // An older system cannot be asked.
    if !available!(macos = 12.0) {
        return Vec::new();
    }
    autoreleasepool(|_| {
        let system = NSWorkspace::sharedWorkspace();
        let mut found = Vec::new();
        if let Some(text) = UTType::typeWithIdentifier(&NSString::from_str("public.plain-text")) {
            let browsers: Vec<_> = NSURL::URLWithString(&NSString::from_str("https://example.com"))
                .map(|page| system.URLsForApplicationsToOpenURL(&page).to_vec())
                .unwrap_or_default()
                .iter()
                .filter_map(|app| app_at(app))
                .collect();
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

fn app_at(place: &NSURL) -> Option<InstalledApp> {
    let id = NSBundle::bundleWithURL(place)?.bundleIdentifier()?;
    // As the Finder shows it: without the ending of a folder that is an app.
    let name = place.lastPathComponent()?.to_string();
    Some(InstalledApp {
        id: id.to_string(),
        name: name.strip_suffix(".app").unwrap_or(&name).to_owned(),
    })
}
