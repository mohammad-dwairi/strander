use std::fmt;
use std::fmt::Display;

use rusqlite::ToSql;
use rusqlite::types::{Assign, FromSql, FromSqlResult, ValueRef};

use crate::foundation::values::Line;
use crate::records::database::columns::refused;

/// The name of an app that the person let use Strander, as the app gives it.
pub type AppName = Line<80>;

/// What stands before the name of an app where the records name who did something.
const APP: &str = "app:";

/// Who does something with the records.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Actor {
    /// The person who uses this Mac.
    Person,
    App(AppName),
}

impl Actor {
    pub(in crate::records) fn parse(text: &str) -> Option<Self> {
        if text == "person" {
            return Some(Self::Person);
        }
        let name = AppName::parse(text.strip_prefix(APP)?).ok()?;
        Some(Self::App(name))
    }

    /// The name of the app, or nothing for the person.
    pub fn app(&self) -> Option<&AppName> {
        match self {
            Self::Person => None,
            Self::App(name) => Some(name),
        }
    }
}

impl Display for Actor {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Person => formatter.write_str("person"),
            Self::App(name) => write!(formatter, "{APP}{}", name.as_str()),
        }
    }
}

impl ToSql for Actor {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.to_string().to_sql(column)
    }
}

impl FromSql for Actor {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::parse(value.as_str()?).ok_or_else(|| refused("it is nobody that Strander knows"))
    }
}
