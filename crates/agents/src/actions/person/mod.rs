//! What is about the person themselves: what they are told and asked. The connection of the app does these.

use schemars::JsonSchema;
use serde::Deserialize;

/// How far an app is.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub(crate) enum GivenStatus {
    Working,
    Finished,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReportStatus {
    /// Whether you go on or are done.
    pub(crate) status: GivenStatus,
    /// What you do or did, in one or two plain sentences.
    pub(crate) summary: String,
    /// What it is about: the id of a document, or the name of a ticket, such as PAY-12.
    #[serde(default)]
    pub(crate) about: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct AskPerson {
    /// The question, in one or two plain sentences that make sense without your conversation.
    #[serde(default)]
    pub(crate) question: Option<String>,
    /// Up to six answers to choose from, each short. The person can always write another one.
    #[serde(default)]
    pub(crate) choices: Option<Vec<String>>,
    /// The id of a question that the person had not answered yet, to go on waiting for it. Give it alone, without `question`.
    #[serde(default)]
    pub(crate) waiting_for: Option<String>,
}
