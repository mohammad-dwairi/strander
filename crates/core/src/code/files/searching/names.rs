//! Tells which names of files fit to what a person typed, and how well.

use super::Marked;
use super::search::marked;

/// What a person typed to find a file, in small letters and without blanks. With a slash in it, it is looked for in the
/// whole way, and otherwise in the name.
pub(super) struct Sought {
    signs: Vec<char>,
    is_way: bool,
}

/// How well a name fits, the best first, and shorter names before longer ones.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub(super) struct Rank(Fit, usize);

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub(super) enum Fit {
    /// The whole name, with its ending or without.
    Whole,
    Start,
    /// At the start of a word, such as `cache` in `PriceCache`.
    Word,
    Within,
    /// The starts of several words, such as `pca` for `PriceCache`.
    Words,
}

pub(super) struct Found {
    pub(super) rank: Rank,
    pub(super) marks: Vec<Marked>,
}

impl Sought {
    pub(super) fn new(text: &str) -> Self {
        let signs: Vec<_> = (text.chars().filter(|sign| !sign.is_whitespace()))
            .map(small)
            .collect();
        Self {
            is_way: signs.contains(&'/'),
            signs,
        }
    }

    /// Where it is in the file at `way`, or nothing when that does not fit.
    pub(super) fn find_in(&self, way: &str) -> Option<Found> {
        let name = way.rfind('/').map_or(0, |slash| slash + 1);
        let from = if self.is_way { 0 } else { name };
        let signs: Vec<_> = way[from..].char_indices().collect();
        let small: Vec<_> = signs.iter().map(|(_, sign)| small(*sign)).collect();
        // Most names lack one of the letters, which is told at once.
        let mut rest = small.iter();
        if !(self.signs.iter()).all(|wanted| rest.any(|sign| sign == wanted)) {
            return None;
        }

        let starts: Vec<_> = (0..signs.len())
            .map(|at| {
                let sign = signs[at].1;
                let before = at.checked_sub(1).map(|before| signs[before].1);
                before.is_none_or(|before| {
                    // A dot or a slash that is typed can be any one of the name.
                    !sign.is_alphanumeric()
                        || !before.is_alphanumeric()
                        || (sign.is_uppercase() && !before.is_uppercase())
                        || (sign.is_numeric() && !before.is_numeric())
                })
            })
            .collect();
        let (fit, places) = self
            .in_one_part(&small, &starts)
            .or_else(|| Some((Fit::Words, self.in_words(&small, &starts)?)))?;

        let mut marks: Vec<Marked> = Vec::new();
        for place in places {
            let (at, sign) = signs[place];
            let mark = marked(way, from + at, from + at + sign.len_utf8());
            match marks.last_mut() {
                Some(last) if last.1 == mark.0 => last.1 = mark.1,
                _ => marks.push(mark),
            }
        }
        Some(Found {
            rank: Rank(fit, signs.len()),
            marks,
        })
    }

    /// The best place that has all of it, one letter after the other.
    fn in_one_part(&self, small: &[char], starts: &[bool]) -> Option<(Fit, Vec<usize>)> {
        let count = self.signs.len();
        let ending = small.iter().rposition(|sign| *sign == '.');
        (small.windows(count).enumerate())
            .filter(|(_, part)| *part == self.signs)
            .map(|(at, _)| {
                let end = at + count;
                let fit = match at {
                    0 if end == small.len() || Some(end) == ending => Fit::Whole,
                    0 => Fit::Start,
                    _ if starts[at] => Fit::Word,
                    _ => Fit::Within,
                };
                (fit, at)
            })
            .min()
            .map(|(fit, at)| (fit, (at..at + count).collect()))
    }

    /// The places of its letters, each of which follows the one before or starts a word.
    fn in_words(&self, small: &[char], starts: &[bool]) -> Option<Vec<usize>> {
        // For each letter, where it can be when all before it have a place.
        let mut can_be: Vec<Vec<bool>> = Vec::with_capacity(self.signs.len());
        for wanted in &self.signs {
            let before = can_be.last();
            // Whether the letter before has a place further left. The first letter needs none.
            let mut is_after = before.is_none();
            let row = (0..small.len())
                .map(|at| {
                    let follows = at > 0 && before.is_some_and(|before| before[at - 1]);
                    is_after |= follows;
                    small[at] == *wanted && (follows || (is_after && starts[at]))
                })
                .collect();
            can_be.push(row);
        }

        let mut places = Vec::with_capacity(self.signs.len());
        let mut end = small.len();
        for row in can_be.iter().rev() {
            // What follows without a gap is easier to see. Otherwise the nearest one is taken.
            let follows = places.last().and_then(|next: &usize| next.checked_sub(1));
            let at = follows
                .filter(|at| row[*at])
                .or_else(|| row[..end].iter().rposition(|can_be| *can_be))?;
            // The one before a letter that starts no word can always be right before it, and so is the next place.
            places.push(at);
            end = at;
        }
        places.reverse();
        Some(places)
    }
}

/// The small letter of a sign, or the first sign of it.
fn small(sign: char) -> char {
    sign.to_lowercase().next().unwrap_or(sign)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The way with what was found in brackets.
    fn found(sought: &str, way: &str) -> Option<String> {
        let found = Sought::new(sought).find_in(way)?;
        let mut units: Vec<_> = way.encode_utf16().collect();
        for Marked(from, to) in found.marks.into_iter().rev() {
            units.insert(to, u16::from(b']'));
            units.insert(from, u16::from(b'['));
        }
        Some(String::from_utf16(&units).unwrap())
    }

    #[test]
    fn should_find_a_name_by_a_part_of_it_or_by_the_starts_of_its_words() {
        for (sought, way, shown) in [
            ("pricecache", "src/PriceCache.java", "src/[PriceCache].java"),
            (
                "price cache",
                "src/PriceCache.java",
                "src/[PriceCache].java",
            ),
            ("cache", "cache/PriceCache.java", "cache/Price[Cache].java"),
            ("ache", "PriceCache.java", "PriceC[ache].java"),
            ("pc", "PriceCache.java", "[P]rice[C]ache.java"),
            ("prca", "PriceCache.java", "[Pr]ice[Ca]che.java"),
            ("pcj", "price_cache.java", "[p]rice_[c]ache.[j]ava"),
            // The first `C` leads nowhere.
            ("ccj", "ClientCache.js", "[C]lient[C]ache.[j]s"),
            ("cata", "CaTCaTa.x", "CaT[CaTa].x"),
            (
                "s/pc",
                "src/shop/PriceCache.java",
                "src/[s]hop[/P]rice[C]ache.java",
            ),
            ("pc.j", "PriceCache.java", "[P]rice[C]ache[.j]ava"),
            ("üb", "docs/😀 Über.md", "docs/😀 [Üb]er.md"),
        ] {
            assert_eq!(found(sought, way).as_deref(), Some(shown), "{sought}");
        }
        for (sought, way) in [
            ("src", "src/PriceCache.java"),
            ("pcx", "PriceCache.java"),
            ("cp", "PriceCache.java"),
            ("pch", "PriceCache.java"),
        ] {
            assert_eq!(found(sought, way), None, "{sought}");
        }
    }

    #[test]
    fn should_rank_the_nearest_name_first() {
        let ways = [
            "Cache.java",
            "CacheKey.java",
            "PriceCache.java",
            "LongPriceCache.java",
            "Precached.java",
            "CoreAche.java",
        ];
        let ranks = ways.map(|way| Sought::new("cache").find_in(way).unwrap().rank);
        assert!(ranks.is_sorted(), "{ranks:?}");
    }
}
