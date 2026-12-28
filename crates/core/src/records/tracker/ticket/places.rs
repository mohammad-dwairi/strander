//! Places that are text. Between two of them there is always another one, so a move gives a new place to the one that is
//! moved and to nothing else. Two people who move two records do not get into each other's way then.
//!
//! A place has digits of base 36 and is compared sign for sign. It has six of them when it is before or behind all others,
//! and more in between.

const DIGITS: &[u8; 36] = b"0123456789abcdefghijklmnopqrstuvwxyz";
const BASE: u64 = 36;

/// How many digits a place at an end has: enough to move there two billion times.
const WIDTH: usize = 6;

/// A place behind `after` and before `before`, where nothing is on that side without one. `after` is less than `before`.
pub(super) fn between(after: Option<&str>, before: Option<&str>) -> String {
    match (after, before) {
        (None, None) => format!("i{}", "0".repeat(WIDTH - 1)),
        (Some(after), None) => written(number(after) + 1),
        // A place in between has more digits than its start, so the one before it can be the start itself.
        (None, Some(before)) => written(number(before) - 1),
        (Some(after), Some(before)) => middle(after.as_bytes(), before.as_bytes()),
    }
}

fn digit(sign: u8) -> u64 {
    (DIGITS.iter().position(|digit| *digit == sign)).map_or(0, |digit| digit as u64)
}

fn sign(digit: u64) -> char {
    char::from(DIGITS[(digit % BASE) as usize])
}

/// The number that the first digits of `place` are.
fn number(place: &str) -> u64 {
    let signs = place.bytes().chain(std::iter::repeat(b'0'));
    (signs.take(WIDTH)).fold(0, |number, sign| number * BASE + digit(sign))
}

fn written(mut number: u64) -> String {
    let mut signs = [' '; WIDTH];
    for place in signs.iter_mut().rev() {
        *place = sign(number);
        number /= BASE;
    }
    signs.iter().collect()
}

/// It never ends in a zero, because nothing would be between it and the same one without it.
fn middle(after: &[u8], before: &[u8]) -> String {
    let mut place = String::new();
    // Once it is less than `before` at one digit, what stands behind that does not matter.
    let mut is_open = false;
    for at in 0.. {
        let low = after.get(at).map_or(0, |sign| digit(*sign));
        let high = match before.get(at) {
            Some(sign) if !is_open => digit(*sign),
            _ => BASE,
        };
        if high.saturating_sub(low) > 1 {
            place.push(sign(low + (high - low) / 2));
            break;
        }
        place.push(sign(low));
        is_open |= low < high;
    }
    place
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_stay_short_at_both_ends() {
        let (mut first, mut last) = (between(None, None), between(None, None));
        for _ in 0..5000 {
            let (before, after) = (between(None, Some(&first)), between(Some(&last), None));
            assert!(before < first && last < after);
            (first, last) = (before, after);
        }
        assert_eq!((first.len(), last.len()), (WIDTH, WIDTH));
    }

    /// As when a person puts one ticket after another somewhere, a thousand times.
    #[test]
    fn should_find_a_place_between_any_two() {
        let mut places: Vec<String> = Vec::new();
        let mut random: usize = 7;
        for turn in 0..3000 {
            random = (random * 1_103_515_245 + 12345) % (1 << 31);
            // At random, or always near the start, the middle and the end of a few.
            let at = match turn % 4 {
                0 => random % (places.len() + 1),
                1 => places.len().min(1),
                2 => places.len() / 2,
                _ => places.len() - usize::from(!places.is_empty()),
            };
            let after = (at > 0).then(|| places[at - 1].as_str());
            let before = places.get(at).map(String::as_str);
            let new = between(after, before);
            assert!(
                after.is_none_or(|after| after < new.as_str()),
                "{after:?} {new}"
            );
            assert!(
                before.is_none_or(|before| new.as_str() < before),
                "{new} {before:?}"
            );
            places.insert(at, new);
        }
    }
}
