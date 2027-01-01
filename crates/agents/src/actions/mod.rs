//! What an app can do in Strander: each action with its name, the words that tell an AI when to use it, and what it takes.
//!
//! They are one list, so that the helper offers exactly what the open Strander does. Whoever else is to do something here for
//! the person takes the same ones. An action never deletes, and never reaches the settings, a terminal, Git or the text of a
//! code file. What it says of a pull request stays here until the person sends it.
//!
//! Each folder here has the actions on one kind of thing, with what they take. [`list`] names all of them, and [`run`] leads each
//! one to its folder.

mod around;
mod beginning;
mod changes;
mod contents;
mod context;
mod done;
mod folders;
mod given;
mod instructions;
mod items;
mod list;
mod person;
mod places;
mod projects;
mod pull_requests;
mod questions;
mod refusal;
mod reminders;
mod repositories;
mod run;
mod search;
mod tickets;
mod trackers;

pub(crate) use around::Around;
pub(crate) use beginning::begin;
pub(crate) use done::Done;
pub(crate) use given::{line, text};
pub(crate) use instructions::{projects_of, reminder, words, words_without};
pub(crate) use list::{AGENT, Action};
pub use list::{Definition, all};
pub(crate) use person::{AskPerson, GivenStatus, ReportStatus};
pub use places::WorkPlace;
pub(crate) use places::{find_place, ticket};
pub(crate) use refusal::Refusal;
pub(crate) use run::run;
pub(crate) use tickets::{ClaimTicket, ReleaseTicket, claim, is_done, release};
