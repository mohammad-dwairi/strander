use std::io;

use super::text::LARGEST_FILE;

/// Why something could not be done with the files of a codebase. None of them says what stands in a file.
#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum CodeError {
    #[error("The folder of the codebase is not there.")]
    CodebaseMissing,
    #[error("The file does not exist.")]
    NotFound,
    #[error("The file is not in the codebase.")]
    Outside,
    #[error("The file is no text.")]
    NoText,
    #[error("The file is no image that is shown.")]
    NoImage,
    #[error("The file is larger than {LARGEST_FILE} bytes.")]
    TooLarge,
    #[error("The file cannot be written.")]
    ReadOnly,
    #[error("The system does not let Strander at the file.")]
    NotAllowed,
    #[error("Something of that name is there already.")]
    Exists,
    #[error("The disk takes no such name.")]
    BadName,
    #[error("A folder cannot go into itself.")]
    InItself,
    #[error("The folder has Git in it, which only Git writes.")]
    HasGit,
    #[error("The file was changed since it was read.")]
    Changed,
    #[error("The files of the codebase could not be read or written: {0}")]
    System(String),
}

impl From<io::Error> for CodeError {
    fn from(error: io::Error) -> Self {
        match error.kind() {
            io::ErrorKind::NotFound | io::ErrorKind::NotADirectory => Self::NotFound,
            io::ErrorKind::PermissionDenied | io::ErrorKind::ReadOnlyFilesystem => Self::NotAllowed,
            io::ErrorKind::AlreadyExists => Self::Exists,
            io::ErrorKind::InvalidFilename => Self::BadName,
            // An error that was made by hand can name a file, and what is said here goes into the log.
            kind => Self::System(match error.raw_os_error() {
                Some(_) => error.to_string(),
                None => kind.to_string(),
            }),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_not_say_the_name_of_a_file() {
        let error = io::Error::new(io::ErrorKind::StorageFull, "full at /Users/someone/Taxes");
        let CodeError::System(said) = CodeError::from(error) else {
            panic!("it is a failure of the system")
        };
        assert!(!said.contains("Taxes"), "{said}");
        assert!(!said.is_empty());
    }
}
