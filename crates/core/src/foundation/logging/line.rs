use log::Level;
use serde::Serialize;
use time::format_description::well_known::Rfc3339;
use time::{OffsetDateTime, UtcOffset};

use super::mask::Masker;

#[derive(Serialize)]
struct Line<'a> {
    time: String,
    level: &'static str,
    target: &'a str,
    message: String,
}

/// One record as one line of JSON: the time now in UTC, the level, the target and the masked message. A line break in
/// the message is escaped, so a message cannot add a line of its own.
pub fn line(masker: &Masker, level: Level, target: &str, message: &str) -> String {
    line_at(masker, OffsetDateTime::now_utc(), level, target, message)
}

fn line_at(
    masker: &Masker,
    time: OffsetDateTime,
    level: Level,
    target: &str,
    message: &str,
) -> String {
    let line = Line {
        time: time
            .to_offset(UtcOffset::UTC)
            .format(&Rfc3339)
            .unwrap_or_default(),
        level: level.as_str(),
        target,
        message: masker.mask(message),
    };
    serde_json::to_string(&line).unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use serde_json::{Value, json};
    use time::macros::datetime;

    use super::super::Secrets;
    use super::*;

    #[test]
    fn should_write_one_line_of_json_with_the_message_masked() {
        let masker = Masker::new(None, Secrets::default());

        let line = line_at(
            &masker,
            datetime!(2026-12-24 10:00:00.5 +3),
            Level::Warn,
            "strander::local",
            "first\npassword=hunter2",
        );

        assert!(!line.contains('\n'));
        assert_eq!(
            serde_json::from_str::<Value>(&line).unwrap(),
            json!({
                "time": "2026-12-24T07:00:00.5Z",
                "level": "WARN",
                "target": "strander::local",
                "message": "first\npassword=[masked]",
            })
        );
    }
}
