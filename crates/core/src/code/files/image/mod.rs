//! The images among the files, which the page draws, and what is known of any file without its bytes.

mod kind;

use std::fs;

use time::OffsetDateTime;

use super::Code;
use super::failure::CodeError;
use super::place::resolve;
use crate::foundation::values::Way;
pub(in crate::code) use kind::is_shown;

/// The largest image that is shown, in bytes. A photo of a good camera is smaller.
const LARGEST_IMAGE: u64 = 50 * 1024 * 1024;

impl Code {
    /// The bytes of the image at `way`: a PNG, a JPEG, a GIF or a WebP, whatever its name says.
    ///
    /// # Errors
    ///
    /// Fails when there is no such file in the folder, and when it is no image that is shown.
    pub async fn image(&self, way: Way) -> Result<Vec<u8>, CodeError> {
        self.on_disk(move |root| {
            let file = resolve(root, &way)?;
            let about = file.metadata()?;
            // To read a pipe could wait for ever.
            if !about.is_file() {
                return Err(CodeError::NotFound);
            }
            if about.len() > LARGEST_IMAGE {
                return Err(CodeError::NoImage);
            }
            let bytes = fs::read(file)?;
            is_shown(&bytes).then_some(bytes).ok_or(CodeError::NoImage)
        })
        .await
    }

    /// How large the file at `way` is, in bytes, and when it was changed.
    ///
    /// # Errors
    ///
    /// Fails when there is no such file in the folder.
    pub async fn facts_of(&self, way: Way) -> Result<(u64, OffsetDateTime), CodeError> {
        let file = self.place_of(way).await?;
        self.on_disk(move |_| {
            let about = file.metadata()?;
            Ok((about.len(), about.modified()?.into()))
        })
        .await
    }
}
