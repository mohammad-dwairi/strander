/// Deals out the places of some rows among them again, by name and the folders first. Each row says whether it is an
/// item, its name and its place.
pub(in crate::records) fn deal_out(mut rows: Vec<(bool, &str, &mut u32)>) {
    let mut places: Vec<_> = rows.iter().map(|(.., place)| **place).collect();
    places.sort_unstable();
    rows.sort_by_cached_key(|(is_item, name, _)| (*is_item, natural(name)));
    for ((.., place), sorted) in rows.into_iter().zip(places) {
        *place = sorted;
    }
}

/// A part of a name as people order it: a number by its size, and words without regard to capitals.
#[derive(PartialEq, Eq, PartialOrd, Ord)]
enum Part {
    /// How many digits it has without its first zeros, and these digits.
    Number(usize, String),
    Words(String),
}

/// What a name is ordered by, so that "scratch10" comes after "scratch9".
fn natural(name: &str) -> Vec<Part> {
    let name = name.to_lowercase();
    let is_digit = |letter: char| letter.is_ascii_digit();
    let mut parts = Vec::new();
    let mut rest = name.as_str();
    while !rest.is_empty() {
        let is_number = rest.starts_with(is_digit);
        let end = rest.find(|letter| is_digit(letter) != is_number);
        let (part, after) = rest.split_at(end.unwrap_or(rest.len()));
        parts.push(if is_number {
            let digits = part.trim_start_matches('0');
            Part::Number(digits.len(), digits.into())
        } else {
            Part::Words(part.into())
        });
        rest = after;
    }
    parts
}
