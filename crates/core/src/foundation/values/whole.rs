use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize};

/// A whole number from `MIN` to `MAX`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct Whole<const MIN: i32, const MAX: i32>(i32);

impl<const MIN: i32, const MAX: i32> Whole<MIN, MAX> {
    /// The number that `number` is.
    ///
    /// # Errors
    ///
    /// Fails with the limits when it is not within them.
    pub fn new(number: i32) -> Result<Self, String> {
        if (MIN..=MAX).contains(&number) {
            Ok(Self(number))
        } else {
            Err(format!("a number is not from {MIN} to {MAX}"))
        }
    }

    pub fn get(self) -> i32 {
        self.0
    }
}

impl<'de, const MIN: i32, const MAX: i32> Deserialize<'de> for Whole<MIN, MAX> {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Self::new(i32::deserialize(deserializer)?).map_err(D::Error::custom)
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{from_value, json};

    use super::*;

    #[test]
    fn should_take_a_whole_number_within_its_limits() {
        let read = |number| from_value::<Whole<-2, 3>>(number).ok().map(|whole| whole.0);

        assert_eq!(read(json!(-2)), Some(-2));
        assert_eq!(read(json!(3)), Some(3));
        assert_eq!(read(json!(-3)), None);
        assert_eq!(read(json!(4)), None);
        assert_eq!(read(json!(1.5)), None);
    }
}
