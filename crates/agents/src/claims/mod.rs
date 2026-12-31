//! Which agent has taken which ticket, so that two of them never work on the same one.
//!
//! It is known while they are connected, and kept nowhere: what stays is the column that the ticket is in. An agent that goes
//! without a word leaves its tickets free, and each of them still under way for the next one to see.

use std::collections::HashMap;

use serde::Serialize;
use strander_core::foundation::values::Id;
use strander_core::records::AppName;
use ts_rs::TS;

use crate::access::is_of;

/// A ticket that an agent has.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Claim {
    #[ts(type = "string")]
    pub ticket_id: Id,
    /// The app and its agent, as in what they did.
    #[ts(type = "string")]
    pub app: AppName,
}

/// Who has which ticket.
pub(crate) type Holders = HashMap<Id, AppName>;

/// Who has what, by the id of the ticket.
#[derive(Debug, Default)]
pub(crate) struct Claims(HashMap<Id, Held>);

#[derive(Debug)]
struct Held {
    connection: Id,
    app: AppName,
}

impl Claims {
    /// Gives a ticket to `app`, or says who has it. Whoever has it does not get it again: that would be another agent of the
    /// same name.
    pub(crate) fn take(
        &mut self,
        ticket: Id,
        connection: Id,
        app: &AppName,
    ) -> Result<(), AppName> {
        if let Some(held) = self.0.get(&ticket) {
            return Err(held.app.clone());
        }
        let app = app.clone();
        self.0.insert(ticket, Held { connection, app });
        Ok(())
    }

    pub(crate) fn holder(&self, ticket: Id) -> Option<&AppName> {
        self.0.get(&ticket).map(|held| &held.app)
    }

    /// Whether there was one to end.
    pub(crate) fn end(&mut self, ticket: Id) -> bool {
        self.0.remove(&ticket).is_some()
    }

    /// Ends what a connection had when it goes.
    pub(crate) fn end_all_of(&mut self, connection: Id) {
        self.0.retain(|_, held| held.connection != connection);
    }

    /// Ends what an app and its agents had when the person does not let it use Strander any more.
    pub(crate) fn end_all_by(&mut self, app: &AppName) {
        self.0.retain(|_, held| !is_of(&held.app, app));
    }

    pub(crate) fn end_all(&mut self) {
        self.0.clear();
    }

    pub(crate) fn all(&self) -> Vec<Claim> {
        let mut all: Vec<_> = (self.0.iter())
            .map(|(ticket, held)| Claim {
                ticket_id: *ticket,
                app: held.app.clone(),
            })
            .collect();
        all.sort_by_key(|claim| claim.ticket_id);
        all
    }

    /// The same for the actions that say who has a ticket.
    pub(crate) fn by_ticket(&self) -> Holders {
        (self.0.iter())
            .map(|(ticket, held)| (*ticket, held.app.clone()))
            .collect()
    }
}
