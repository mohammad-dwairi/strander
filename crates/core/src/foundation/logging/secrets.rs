use std::sync::{Arc, PoisonError, RwLock};

/// The secret values the app holds, such as tokens, which the log masks wherever they appear. Clones share one
/// registry: a module that receives a secret adds it here before anything could log it.
#[derive(Debug, Clone, Default)]
pub struct Secrets(Arc<RwLock<Vec<String>>>);

impl Secrets {
    /// Adds `value` to the values the log masks. An empty value is ignored.
    pub fn register(&self, value: impl Into<String>) {
        let value = value.into();
        if value.is_empty() {
            return;
        }
        let mut values = self.0.write().unwrap_or_else(PoisonError::into_inner);
        if !values.contains(&value) {
            values.push(value);
            // Longest first, so a secret that contains another is masked whole.
            values.sort_by_key(|value| std::cmp::Reverse(value.len()));
        }
    }

    /// Replaces every registered value in `text` with `mask`.
    pub(super) fn mask(&self, text: &str, mask: &str) -> String {
        let values = self.0.read().unwrap_or_else(PoisonError::into_inner);
        values.iter().fold(text.to_owned(), |text, value| {
            text.replace(value.as_str(), mask)
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_mask_every_registered_value_in_every_clone() {
        let secrets = Secrets::default();
        let clone = secrets.clone();

        clone.register("first-secret");
        secrets.register("second-secret");

        assert_eq!(
            secrets.mask("a first-secret, a second-secret and first-secret", "*"),
            "a *, a * and *"
        );
    }

    #[test]
    fn should_mask_a_secret_that_contains_another_whole() {
        let secrets = Secrets::default();

        secrets.register("abc");
        secrets.register("abcdef");

        assert_eq!(secrets.mask("x abcdef x", "*"), "x * x");
    }

    #[test]
    fn should_ignore_an_empty_value() {
        let secrets = Secrets::default();

        secrets.register("");

        assert_eq!(secrets.mask("text", "*"), "text");
    }
}
