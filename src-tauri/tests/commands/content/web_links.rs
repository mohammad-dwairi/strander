use std::fs;

use serde_json::json;

use crate::support::{app, call, open};

#[test]
fn should_open_only_a_page_of_the_web_in_the_browser() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let show = |address: &str| {
        call(
            &window,
            "open_web_page",
            json!({"args": {"address": address}}),
        )
    };
    let opened = || fs::read_to_string(folder.path().join("opened")).ok();

    for refused in [
        "",
        "-a Calculator",
        "/Applications",
        "file:///Applications",
        "javascript:alert(1)",
        "strander://item/1",
        "https://someone:secret@example.com",
    ] {
        let error = show(refused).unwrap_err();
        assert_eq!(error["code"], "arguments.invalid", "{refused}");
    }
    assert_eq!(opened(), None);

    show("https://example.com/a?b=c d").unwrap();
    assert_eq!(opened().as_deref(), Some("https://example.com/a?b=c%20d"));
}
