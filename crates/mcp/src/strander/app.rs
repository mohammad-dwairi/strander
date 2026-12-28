//! The app at the other end.

/// The app that started this program, as it says itself.
#[derive(Debug, Clone, Default)]
pub(crate) struct App {
    pub(super) name: String,
    /// For how many seconds it waits for an answer before it gives a call up.
    pub(super) patience: u32,
}

impl App {
    pub(crate) fn new(name: &str, title: Option<&str>) -> Self {
        // Claude Code waits as long as it takes. What others do is not known, and a minute is common.
        let patience = if name == "claude-code" { 1500 } else { 50 };
        let name = title
            .filter(|title| !title.trim().is_empty())
            .unwrap_or(name)
            .to_owned();
        Self { name, patience }
    }
}
