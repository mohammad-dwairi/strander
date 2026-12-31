use serde_json::Value;

use super::{Found, FoundKind, Whereabouts};
use crate::foundation::values::{Id, Line};

/// How many characters an excerpt has on each side of the word that was found.
const AROUND: usize = 80;

/// What an item says that nobody wrote as words: what a part of it is, and where and how it is drawn.
const NO_WORDS: [&str; 19] = [
    "kind",
    "id",
    "screens",
    "look",
    "background",
    "type",
    "colour",
    "paper",
    "itemId",
    "shape",
    "style",
    "fromNode",
    "fromSide",
    "fromEnd",
    "toNode",
    "toSide",
    "toEnd",
    "bends",
    "commit",
];

/// Collects what has all the words, first by what it is called and then by what is written in it.
pub(super) struct Search<'w> {
    words: &'w [String],
    /// How many are kept of each of the two.
    most: usize,
    /// The workspace in which nothing is found, if any.
    hidden: Option<Id>,
    by_title: Vec<Found>,
    by_text: Vec<Found>,
}

/// What was not found by its name, and can still be by what it says.
pub(super) struct Unnamed {
    at: Whereabouts,
    kind: FoundKind,
    title: String,
    /// What it is called, in small letters.
    named: String,
}

impl<'w> Search<'w> {
    pub(super) fn new(words: &'w [String], most: usize, hidden: Option<Id>) -> Self {
        Self {
            words,
            most,
            hidden,
            by_title: Vec::new(),
            by_text: Vec::new(),
        }
    }

    /// Whether nothing more is kept, whatever comes.
    pub(super) fn is_full(&self) -> bool {
        self.by_title.len() == self.most
    }

    /// Takes what has all the words in what it is called. Anything else is given back while one more can be found by
    /// what is written in it, for [`Search::look_in`]: so that is read of those alone.
    pub(super) fn look(
        &mut self,
        at: Whereabouts,
        kind: FoundKind,
        title: String,
    ) -> Option<Unnamed> {
        if self.is_full() || self.hidden == Some(at.workspace()) {
            return None;
        }
        let named = match &kind {
            FoundKind::Ticket(_, name) => format!("{name} {title}").to_lowercase(),
            FoundKind::Tracker(key) => format!("{} {title}", key.as_str()).to_lowercase(),
            _ => title.to_lowercase(),
        };
        if self.words.iter().all(|word| named.contains(word)) {
            self.by_title.push(Found {
                at,
                kind,
                title,
                excerpt: None,
            });
            return None;
        }
        (self.by_text.len() < self.most).then_some(Unnamed {
            at,
            kind,
            title,
            named,
        })
    }

    /// Takes what has the words that its name lacks in what it says.
    pub(super) fn look_in(&mut self, unnamed: Unnamed, said: &[&str]) {
        let Unnamed {
            at,
            kind,
            title,
            named,
        } = unnamed;
        let lower: Vec<String> = said.iter().map(|text| text.to_lowercase()).collect();
        let has =
            |word: &String| named.contains(word) || lower.iter().any(|text| text.contains(word));
        if self.words.iter().all(has) {
            let excerpt = said.iter().zip(&lower).find_map(|(text, lower)| {
                let place = self.words.iter().find_map(|word| lower.find(word))?;
                // In a few languages a small letter takes more bytes, and its place is not that in the text.
                let is_same = text.len() == lower.len() && text.is_char_boundary(place);
                Some(excerpt(if is_same { text } else { lower }, place))
            });
            self.by_text.push(Found {
                at,
                kind,
                title,
                excerpt,
            });
        }
    }

    pub(super) fn end(mut self) -> Vec<Found> {
        self.by_title.append(&mut self.by_text);
        self.by_title.truncate(self.most);
        self.by_title
    }
}

pub(super) fn words_of(text: &Line<200>) -> Vec<String> {
    (text.as_str().split_whitespace())
        .map(str::to_lowercase)
        .collect()
}

/// Every text in what an item says that a person or an app wrote.
pub(super) fn texts_of<'v>(value: &'v Value, texts: &mut Vec<&'v str>) {
    match value {
        Value::String(text) => texts.push(text),
        Value::Array(all) => all.iter().for_each(|one| texts_of(one, texts)),
        Value::Object(all) => (all.iter())
            .filter(|(name, _)| !NO_WORDS.contains(&name.as_str()))
            .for_each(|(_, one)| texts_of(one, texts)),
        _ => {}
    }
}

/// The words around `place` on one line.
fn excerpt(text: &str, place: usize) -> String {
    let start = (text[..place].char_indices().rev())
        .take(AROUND)
        .last()
        .map_or(place, |(start, _)| start);
    let around: String = text[start..].chars().take(2 * AROUND).collect();
    around.split_whitespace().collect::<Vec<_>>().join(" ")
}
