//! How the values of the records stand in the columns of the database. What is read is checked by the type it is read as,
//! and an error never says what stands there: it is a person's text.

use rusqlite::ToSql;
use rusqlite::types::{Assign, FromSql, FromSqlError, FromSqlResult, ValueRef};
use serde::Serialize;
use serde::de::value::{Error, StrDeserializer};
use serde::de::{DeserializeOwned, IntoDeserializer};
use time::OffsetDateTime;

use crate::code::Way;
use crate::git::CommitId;
use crate::github::GitHubRepository;
use crate::local::LocalError;
use crate::records::{Actor, CodebaseFolder, CommentText, TrackerKey};
use crate::values::{Day, DayTime, Id, Line, Text, Whole};

fn refused(reason: impl Into<String>) -> FromSqlError {
    FromSqlError::Other(reason.into().into())
}

impl ToSql for Id {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.to_string().to_sql(column)
    }
}

impl FromSql for Id {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::parse(value.as_str()?).ok_or_else(|| refused("it is no id"))
    }
}

impl ToSql for Day {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.to_string().to_sql(column)
    }
}

impl FromSql for Day {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::parse(value.as_str()?).ok_or_else(|| refused("it is no day"))
    }
}

impl ToSql for DayTime {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.to_string().to_sql(column)
    }
}

impl FromSql for DayTime {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::parse(value.as_str()?).ok_or_else(|| refused("it is no time of a day"))
    }
}

impl<const MAX: usize> ToSql for Line<MAX> {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.as_str().to_sql(column)
    }
}

impl<const MAX: usize> FromSql for Line<MAX> {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::parse(value.as_str()?).map_err(refused)
    }
}

impl<const MAX: usize> ToSql for Text<MAX> {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.as_str().to_sql(column)
    }
}

impl<const MAX: usize> FromSql for Text<MAX> {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::parse(value.as_str()?).map_err(refused)
    }
}

impl ToSql for CodebaseFolder {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.as_str().to_sql(column)
    }
}

impl FromSql for CodebaseFolder {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::kept(value.as_str()?).ok_or_else(|| refused("it is no path of a folder"))
    }
}

impl ToSql for GitHubRepository {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.to_string().to_sql(column)
    }
}

impl FromSql for GitHubRepository {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::parse(value.as_str()?).ok_or_else(|| refused("it is no repository of GitHub"))
    }
}

impl ToSql for Way {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.as_str().to_sql(column)
    }
}

impl FromSql for Way {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::parse(value.as_str()?).map_err(|_| refused("it is no way of a file"))
    }
}

impl ToSql for CommitId {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.as_str().to_sql(column)
    }
}

impl FromSql for CommitId {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::parse(value.as_str()?).ok_or_else(|| refused("it is no hash of a commit"))
    }
}

impl ToSql for TrackerKey {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.as_str().to_sql(column)
    }
}

impl FromSql for TrackerKey {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::parse(value.as_str()?).ok_or_else(|| refused("it is no key of a tracker"))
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

impl ToSql for CommentText {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.as_str().to_sql(column)
    }
}

impl FromSql for CommentText {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::try_from(Text::column_result(value)?).map_err(refused)
    }
}

impl<const MIN: i32, const MAX: i32> ToSql for Whole<MIN, MAX> {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.get().to_sql(column)
    }
}

impl<const MIN: i32, const MAX: i32> FromSql for Whole<MIN, MAX> {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::new(i32::column_result(value)?).map_err(refused)
    }
}

/// A moment, to the nanosecond, so that what is read is what was written.
#[derive(Debug, Clone, Copy)]
pub(super) struct Moment(pub(super) OffsetDateTime);

impl ToSql for Moment {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        i64::try_from(self.0.unix_timestamp_nanos())
            .map_err(|error| rusqlite::Error::ToSqlConversionFailure(error.into()))?
            .to_sql(column)
    }
}

impl FromSql for Moment {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        OffsetDateTime::from_unix_timestamp_nanos(value.as_i64()?.into())
            .map(Self)
            .map_err(|_| refused("it is no moment"))
    }
}

/// A value that is one of a few words, such as a colour.
pub(super) struct Word<T>(pub(super) T);

impl<T: Serialize> ToSql for Word<T> {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        match serde_json::to_value(&self.0) {
            Ok(serde_json::Value::String(word)) => word.to_sql(column),
            _ => unreachable!("only what is written as one word is a `Word`"),
        }
    }
}

impl<T: DeserializeOwned> FromSql for Word<T> {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        let word: StrDeserializer<'_, Error> = value.as_str()?.into_deserializer();
        T::deserialize(word)
            .map(Self)
            .map_err(|_| refused("it is no word that Strander knows"))
    }
}

/// A value that is written as JSON.
pub(super) struct Json<T>(pub(super) T);

impl<T: Serialize> ToSql for Json<T> {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        serde_json::to_string(&self.0)
            .map_err(|error| rusqlite::Error::ToSqlConversionFailure(error.into()))?
            .to_sql(column)
    }
}

impl<T: DeserializeOwned> FromSql for Json<T> {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        serde_json::from_str(value.as_str()?)
            .map(Self)
            .map_err(|error| refused(LocalError::damaged(error).to_string()))
    }
}
