use std::fmt;
use std::fmt::Display;

use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize};
use uuid::{Uuid, Variant};

/// The id of a record: a version 7 UUID of the RFC 9562 variant, in canonical form, lowercase with hyphens.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize)]
pub struct Id(Uuid);

impl Id {
    /// The id that `text` is, if it is one.
    pub fn parse(text: &str) -> Option<Self> {
        Uuid::try_parse(text)
            .ok()
            .filter(|id| id.get_version_num() == 7 && id.get_variant() == Variant::RFC4122)
            .filter(|id| id.hyphenated().to_string() == text)
            .map(Self)
    }

    /// A new id. The page makes that of a record that it asks for, where it can.
    #[expect(clippy::new_without_default, reason = "no two are the same")]
    pub fn new() -> Self {
        Self(Uuid::now_v7())
    }
}

impl Display for Id {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.hyphenated().fmt(formatter)
    }
}

impl<'de> Deserialize<'de> for Id {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Self::parse(&String::deserialize(deserializer)?)
            .ok_or_else(|| D::Error::custom("an id is not a version 7 UUID in canonical form"))
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{from_value, json};

    use super::*;

    #[test]
    fn should_take_a_version_7_uuid_in_canonical_form() {
        let text = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";

        let id: Id = from_value(json!(text)).expect("it is an id");

        assert_eq!(json!(id), json!(text));
    }

    #[test]
    fn should_refuse_any_other_id() {
        for other in [
            "0193B5E2-7C4A-7D3E-9F21-4A5B6C7D8E9F",
            "0193b5e27c4a7d3e9f214a5b6c7d8e9f",
            "{0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f}",
            "urn:uuid:0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f",
            "0193b5e2-7c4a-4d3e-9f21-4a5b6c7d8e9f",
            "0193b5e2-7c4a-7d3e-0f21-4a5b6c7d8e9f",
            "0193b5e2-7c4a-7d3e-cf21-4a5b6c7d8e9f",
            "00000000-0000-0000-0000-000000000000",
            "",
            "not an id",
        ] {
            assert!(from_value::<Id>(json!(other)).is_err(), "{other}");
        }
    }
}
