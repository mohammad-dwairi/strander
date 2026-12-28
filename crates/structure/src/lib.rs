//! Which folder of a crate uses which. The folders of each crate depend on each other in one direction, so that one can be read
//! and changed without what is above it, and a test of the crate says the order and asks here whether it is kept.

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::{Path, PathBuf};

/// The folders of one crate, from the bottom to the top. One uses only what stands before it, by way of its `mod.rs`.
pub struct Structure {
    /// Each file of Rust in `src` by its way there, without its tests and its comments.
    sources: BTreeMap<String, String>,
    order: &'static [&'static str],
    everywhere: &'static [&'static str],
}

impl Structure {
    /// Of the crate in the folder `of`. What is in `everywhere` can be used by all of it.
    pub fn read(
        of: &str,
        order: &'static [&'static str],
        everywhere: &'static [&'static str],
    ) -> Self {
        Self {
            sources: sources(&Path::new(of).join("src")),
            order,
            everywhere,
        }
    }

    pub fn sources(&self) -> &BTreeMap<String, String> {
        &self.sources
    }

    /// Which file uses something that is above it, or in no folder of the order.
    pub fn out_of_order(&self) -> Vec<String> {
        let mut found = Vec::new();
        for (path, code) in &self.sources {
            let at = self.place(path);
            for used in used_by(path, code) {
                if self.everywhere.iter().any(|folder| is_in(&used, folder)) {
                    continue;
                }
                // What has no place only puts the others together, and nothing below knows of it.
                if at.is_some_and(|at| self.place(&used).is_none_or(|below| below > at)) {
                    found.push(format!("{path} uses {used}"));
                }
            }
        }
        found
    }

    /// The files without a place, but the programs and those that only say what is in a group, and the places without a file.
    pub fn without_place(&self) -> Vec<String> {
        let files = (self.sources.keys())
            .filter(|path| self.place(path).is_none())
            .filter(|path| !["lib", "main"].contains(&path.as_str()))
            .filter(|path| !path.starts_with("bin/") && !path.ends_with("/mod"));
        let places = (self.order.iter())
            .filter(|folder| !self.sources.keys().any(|path| is_in(path, folder)));
        files
            .cloned()
            .chain(places.map(|&folder| folder.to_owned()))
            .collect()
    }

    /// What the module `path` is a part of: the longest folder of the order that fits.
    fn place(&self, path: &str) -> Option<usize> {
        (self.order.iter().enumerate())
            .filter(|(_, folder)| is_in(path, folder))
            .max_by_key(|(_, folder)| folder.len())
            .map(|(at, _)| at)
    }
}

/// Whether the module `path` is the folder `folder` or in it.
pub fn is_in(path: &str, folder: &str) -> bool {
    (path.strip_prefix(folder)).is_some_and(|rest| rest.is_empty() || rest.starts_with('/'))
}

fn sources(source: &Path) -> BTreeMap<String, String> {
    fn add(folder: &Path, sources: &mut BTreeMap<PathBuf, String>) {
        for entry in fs::read_dir(folder).unwrap() {
            let path = entry.unwrap().path();
            if path.is_dir() {
                add(&path, sources);
            } else if path.extension().is_some_and(|ending| ending == "rs") {
                let text = fs::read_to_string(&path).unwrap();
                let code = text.split("\n#[cfg(test)]\n").next().unwrap();
                let lines = (code.lines()).filter(|line| !line.trim_start().starts_with("//"));
                sources.insert(path, lines.collect::<Vec<_>>().join("\n"));
            }
        }
    }
    let mut sources = BTreeMap::new();
    add(source, &mut sources);
    (sources.into_iter())
        .map(|(path, code)| {
            let path = path.strip_prefix(source).unwrap().with_extension("");
            (path.to_str().unwrap().to_owned(), code)
        })
        .collect()
}

/// Every way that begins at the start of `code`, as in `a::{b, c::d}`, which has two of them.
fn ways(code: &str) -> Vec<String> {
    let end = code.find(|sign: char| !sign.is_alphanumeric() && !"_:".contains(sign));
    let (start, rest) = code.split_at(end.unwrap_or(code.len()));
    let Some(inner) = rest
        .strip_prefix('{')
        .filter(|_| start.is_empty() || start.ends_with("::"))
    else {
        return vec![start.trim_end_matches(':').replace("::", "/")];
    };
    let mut found = Vec::new();
    let (mut depth, mut begin) = (0, 0);
    for (at, sign) in inner.char_indices() {
        match sign {
            '{' => depth += 1,
            '}' if depth > 0 => depth -= 1,
            ',' | '}' if depth == 0 => {
                found.extend(
                    (ways(inner[begin..at].trim()).into_iter())
                        .filter(|way| !way.is_empty())
                        .map(|way| format!("{}{way}", start.replace("::", "/"))),
                );
                begin = at + 1;
                if sign == '}' {
                    break;
                }
            }
            _ => {}
        }
    }
    found
}

/// What the module `path` names of the crate, from its root on.
fn used_by(path: &str, code: &str) -> BTreeSet<String> {
    let path = path.trim_end_matches("/mod");
    // Who may use something says nothing of what it uses.
    let code = code.replace("(in crate::", "(");
    let mut used: BTreeSet<_> = (code.split("crate::").skip(1)).flat_map(ways).collect();
    for line in code.split_inclusive(';') {
        let Some((_, rest)) = line.split_once("use super::") else {
            continue;
        };
        let mut above = Path::new(path).parent().unwrap();
        let mut rest = rest;
        while let Some(further) = rest.strip_prefix("super::") {
            above = above.parent().unwrap();
            rest = further;
        }
        used.extend(
            ways(rest)
                .iter()
                .map(|way| above.join(way).to_str().unwrap().to_owned()),
        );
    }
    used
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_find_all_that_a_file_uses() {
        let code = "use crate::a::{b, c::{self, D}};\nuse super::super::e;\npub(in crate::f) fn one() -> crate::g::H {}";

        let used = used_by("x/y/mod", code);

        let expected = ["a/b", "a/c/self", "a/c/D", "e", "g/H"];
        assert_eq!(used, expected.map(str::to_owned).into());
    }
}
