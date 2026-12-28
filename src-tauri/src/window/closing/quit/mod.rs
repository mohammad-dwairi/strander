//! The question before a quit on a Mac, when a program still runs in a terminal and would end with Strander.
//!
//! The Mac asks the app at every quit, whether it comes from ⌘Q, a menu, the Dock or the end of the person's session. The
//! dialog is the system's, because the window can be closed.

#[cfg(target_os = "macos")]
mod macos;

#[cfg(target_os = "macos")]
pub(crate) use macos::ask_before;

/// The most programs that are named.
const NAMED: usize = 8;

/// What the dialog says of the programs that run, or nothing when none does and nobody is to be asked. One without a name is `None`.
fn words(running: &[Option<String>]) -> Option<String> {
    let mut names: Vec<(String, usize)> = Vec::new();
    for name in running {
        let name = name
            .as_ref()
            .map_or("A program".into(), |name| format!("“{name}”"));
        match names.iter_mut().find(|(other, _)| *other == name) {
            Some((_, count)) => *count += 1,
            None => names.push((name, 1)),
        }
    }
    if let [_] = running {
        let (name, _) = names.first()?;
        return Some(format!(
            "{name} still runs in a terminal, and ends with Strander."
        ));
    }
    if running.is_empty() {
        return None;
    }
    let mut said = String::from("These still run in the terminals, and end with Strander:\n");
    for (name, count) in names.iter().take(NAMED) {
        said.push('\n');
        said.push_str(name);
        if *count > 1 {
            said.push_str(&format!(" ({count})"));
        }
    }
    if names.len() > NAMED {
        said.push_str(&format!("\nand {} more", names.len() - NAMED));
    }
    Some(said)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn said(names: &[&str]) -> Option<String> {
        let names: Vec<_> = names.iter().map(|name| Some((*name).to_owned())).collect();
        words(&names)
    }

    #[test]
    fn should_ask_nothing_when_nothing_runs() {
        assert_eq!(said(&[]), None);
    }

    #[test]
    fn should_name_what_runs() {
        assert_eq!(
            said(&["claude"]).unwrap(),
            "“claude” still runs in a terminal, and ends with Strander."
        );
        assert_eq!(
            words(&[None]).unwrap(),
            "A program still runs in a terminal, and ends with Strander."
        );
        assert_eq!(
            said(&["claude", "node", "claude"]).unwrap(),
            "These still run in the terminals, and end with Strander:\n\n“claude” (2)\n“node”"
        );
    }

    #[test]
    fn should_stay_short_when_much_runs() {
        let names: Vec<_> = (0..20).map(|number| Some(number.to_string())).collect();

        let said = words(&names).unwrap();

        assert!(said.ends_with("“7”\nand 12 more"), "{said}");
    }
}
