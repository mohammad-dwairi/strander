//! What an action knows beside what it is given.

use std::collections::HashMap;

use strander_core::code::github::GitHub;
use strander_core::foundation::values::Id;
use strander_core::records::AppName;

use crate::open::OpenNow;

/// What an action knows beside what it is given.
#[derive(Clone, Copy)]
pub(crate) struct Around<'a> {
    /// What the window shows that the person used last.
    pub(crate) open: Option<&'a OpenNow>,
    /// What the other windows show, as far as the app may know of it.
    pub(crate) elsewhere: &'a [OpenNow],
    /// Whether the person has something of Personal open, which the app may not use.
    pub(crate) is_kept_back: bool,
    pub(crate) uses_personal: bool,
    /// The app, whichever of its agents it is.
    pub(crate) app: &'a AppName,
    /// Who has which ticket.
    pub(crate) claims: &'a HashMap<Id, AppName>,
    pub(crate) github: &'a GitHub,
}
