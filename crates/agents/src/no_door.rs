//! A system without the sockets that `door` needs. No app connects there.

use std::io::{Error, ErrorKind};

use crate::agents::Agents;

pub(crate) struct Door;

impl Door {
    pub(crate) async fn open(_agents: Agents) -> Result<Self, Error> {
        Err(Error::from(ErrorKind::Unsupported))
    }
}
