//! New files and folders.

use std::fs;
use std::path::{Path, PathBuf};

use super::Code;
use super::failure::CodeError;
use super::place::resolve;
use crate::foundation::values::Way;

impl Code {
    /// Creates an empty file at `way`, or a folder, with the folders on the way to it that are not there. Nothing that is
    /// there is changed, and a failure leaves nothing behind.
    ///
    /// # Errors
    ///
    /// Fails when something is there already, when `way` leads out of the codebase, and when it cannot be written there.
    pub async fn create(&self, way: Way, is_folder: bool) -> Result<(), CodeError> {
        self.on_disk(move |root| create(root, &way, is_folder))
            .await
    }
}

/// Creates an empty file or a folder at `way`, with the folders before it that are missing.
fn create(root: &Path, way: &Way, is_folder: bool) -> Result<(), CodeError> {
    let steps: Vec<_> = way.as_str().split('/').collect();
    let (mut place, mut missing) = last_there(root, &steps)?;
    // The codebase itself, for a way that is empty, is there too.
    let Some(name) = missing.pop() else {
        return Err(CodeError::Exists);
    };
    if !place.is_dir() {
        return Err(CodeError::Exists);
    }
    let mut made: Vec<PathBuf> = Vec::new();
    let done = (|| {
        for folder in missing {
            place.push(folder);
            fs::create_dir(&place)?;
            made.push(place.clone());
        }
        place.push(name);
        // Both refuse whatever has that name, also a link that leads nowhere, so nothing is written over or followed.
        if is_folder {
            fs::create_dir(&place)
        } else {
            fs::File::create_new(&place).map(drop)
        }
    })();
    if done.is_err() {
        // Only an empty folder can be removed this way, so what another program put there meanwhile stays.
        for folder in made.iter().rev() {
            let _ = fs::remove_dir(folder);
        }
    }
    Ok(done?)
}

/// The last place on the way that is there, with every link on it followed, and the names after it.
fn last_there<'a>(root: &Path, steps: &[&'a str]) -> Result<(PathBuf, Vec<&'a str>), CodeError> {
    for count in (0..=steps.len()).rev() {
        let way = Way::parse(&steps[..count].join("/")).map_err(|_| CodeError::Outside)?;
        match resolve(root, &way) {
            Err(CodeError::NotFound) => {}
            place => return Ok((place?, steps[count..].to_vec())),
        }
    }
    Err(CodeError::CodebaseMissing)
}
