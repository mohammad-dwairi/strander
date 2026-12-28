use super::ChangeKind;

/// The path of an entry, and how the file differs from the last commit, whatever of it is staged.
pub(super) fn change(entry: &str) -> Option<(&str, ChangeKind)> {
    let (sign, rest) = entry.split_once(' ')?;
    match sign {
        "?" => Some((rest, ChangeKind::Untracked)),
        // 1 XY sub mH mI mW hH hI path
        "1" => {
            let staged = rest.chars().next()?;
            let on_disk = rest.chars().nth(1)?;
            let path = rest.splitn(8, ' ').nth(7)?;
            let kind = match (staged, on_disk) {
                // It came and went without a commit.
                ('A', 'D') => return None,
                ('A', _) | ('.', 'A') => ChangeKind::Added,
                (_, 'D') | ('D', _) => ChangeKind::Removed,
                _ => ChangeKind::Modified,
            };
            Some((path, kind))
        }
        // u XY sub m1 m2 m3 mW h1 h2 h3 path
        "u" => Some((rest.splitn(10, ' ').nth(9)?, ChangeKind::Conflicted)),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::code::git::state::{GitChange, GitState};
    use crate::foundation::values::Way;

    const FILE: &str = "N... 100644 100644 100644 e69de29 e69de29";

    #[test]
    fn should_read_the_branch_and_what_was_changed() {
        let output = [
            "# branch.oid 1234",
            "# branch.head faster checkout",
            "# branch.upstream origin/main",
            "# branch.ab +2 -13",
            &format!("1 .M {FILE} src/a b.rs"),
            &format!("1 AM {FILE} new.rs"),
            &format!("1 AD {FILE} gone.rs"),
            &format!("1 .D {FILE} old.rs"),
            &format!("1 D. {FILE} forgotten.rs"),
            "u UU N... 100644 100644 100644 100644 1 2 3 both.rs",
            "? forgotten.rs",
            "? notes.txt",
            "? .git/config",
            "",
        ]
        .join("\0");

        let state = GitState::parse(output.as_bytes(), false);

        assert_eq!(state.head.as_deref(), Some("1234"));
        assert_eq!(state.branch.as_deref(), Some("faster checkout"));
        assert_eq!(state.upstream.as_deref(), Some("origin/main"));
        assert_eq!((state.ahead, state.behind), (2, 13));
        let changes = (state.changes.iter()).map(|GitChange { path, kind }| (path.as_str(), *kind));
        assert_eq!(
            changes.collect::<Vec<_>>(),
            [
                ("both.rs", ChangeKind::Conflicted),
                ("forgotten.rs", ChangeKind::Modified),
                ("new.rs", ChangeKind::Added),
                ("notes.txt", ChangeKind::Untracked),
                ("old.rs", ChangeKind::Removed),
                ("src/a b.rs", ChangeKind::Modified),
            ]
        );
    }

    #[test]
    fn should_leave_out_the_half_of_an_entry_that_was_cut() {
        let state = GitState::parse(b"# branch.oid (initial)\0? one\0? tw", true);

        assert_eq!(state.head, None);
        assert_eq!(state.changes.len(), 1);
        assert!(state.is_cut);
    }

    #[test]
    fn should_have_every_change_when_only_what_is_ignored_was_cut() {
        let state = GitState::parse(b"? one\0! target/\0! a/b.log\0! c", true);

        let ignored: Vec<_> = state.ignored.iter().map(Way::as_str).collect();
        assert_eq!(ignored, ["target", "a/b.log"]);
        assert_eq!(state.changes.len(), 1);
        assert!(!state.is_cut);
    }
}
