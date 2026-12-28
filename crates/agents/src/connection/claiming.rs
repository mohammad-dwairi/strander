//! Which agent has a ticket: one takes it, and no other gets it meanwhile.

use super::{Caller, Connection, OpenFor};
use crate::access::is_of;
use crate::actions::{self, ClaimTicket, Done, Refusal, ReleaseTicket};

impl Connection {
    pub(super) async fn claim(&self, caller: &Caller, takes: ClaimTicket) -> Result<Done, Refusal> {
        let records = self.records(&caller.app);
        let OpenFor { open, .. } = self.open().await;
        let (at, ticket) = actions::ticket(&records, open.as_ref(), &takes.ticket).await?;
        // The person can have moved it there, and then nobody has it any more.
        if actions::is_done(&records, at, ticket).await? {
            self.apps.state().claims.end(ticket);
        }
        // It is taken before it is looked at, so that only one of two that ask at once goes on.
        let taken = (self.apps.state().claims).take(ticket, self.id, &caller.app);
        if let Err(holder) = taken {
            return Err(Refusal(format!(
                "{} has this ticket. Take another one. When several agents of yours work here, each gives its own name as `agent`.",
                holder.as_str()
            )));
        }
        let claimed = actions::claim(&records, at, ticket, takes.resume.unwrap_or(false)).await;
        if claimed.is_err() {
            self.apps.state().claims.end(ticket);
        }
        claimed
    }

    pub(super) async fn release(
        &self,
        caller: &Caller,
        takes: ReleaseTicket,
    ) -> Result<Done, Refusal> {
        let records = self.records(&caller.app);
        let OpenFor { open, .. } = self.open().await;
        let (at, ticket) = actions::ticket(&records, open.as_ref(), &takes.ticket).await?;
        let holder = self.apps.state().claims.holder(ticket).cloned();
        match holder {
            Some(holder) if is_of(&holder, &self.app) => {}
            Some(holder) => {
                return Err(Refusal(format!(
                    "{} has this ticket, and only that app gives it back.",
                    holder.as_str()
                )));
            }
            None => return Err(Refusal::new("Nobody has this ticket.")),
        }
        let done = actions::release(&records, at, ticket, takes.column.as_deref()).await?;
        self.apps.state().claims.end(ticket);
        Ok(done)
    }
}
