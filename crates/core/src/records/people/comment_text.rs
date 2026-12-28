use rusqlite::ToSql;
use rusqlite::types::{Assign, FromSql, FromSqlResult, ValueRef};
use serde::{Deserialize, Serialize};

use crate::foundation::values::Text;
use crate::records::database::columns::refused;

/// The text of a comment, which says something.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(try_from = "Text<20_000>")]
pub struct CommentText(Text<20_000>);

impl CommentText {
    pub fn as_str(&self) -> &str {
        self.0.as_str()
    }
}

impl TryFrom<Text<20_000>> for CommentText {
    type Error = &'static str;

    fn try_from(text: Text<20_000>) -> Result<Self, Self::Error> {
        if text.as_str().is_empty() {
            return Err("a comment is blank");
        }
        Ok(Self(text))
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
