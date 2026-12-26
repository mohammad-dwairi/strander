use std::fs::{self, DirEntry};
use std::io::{self, ErrorKind, Write};
use std::path::Path;
use std::time::{Duration, SystemTime};

use atomic_write_file::AtomicWriteFile;
use serde::Serialize;
use serde::de::DeserializeOwned;
use serde_json::Value;

use super::LocalError;

/// Reads the file at `path`, whose `version` field must be from 1 to `version`. A missing file gives `None`.
///
/// # Errors
///
/// Fails, and leaves the file as it is, when it cannot be read, when a newer version of Rover wrote it and when it does
/// not parse. What a person wrote is in it, so it is never replaced by an empty one.
pub(crate) fn read<T: DeserializeOwned>(
    path: &Path,
    version: u64,
) -> Result<Option<T>, LocalError> {
    let bytes = match fs::read(path) {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(error.into()),
    };
    let json: Value = serde_json::from_slice(&bytes).map_err(LocalError::damaged)?;
    match json.get("version").and_then(Value::as_u64) {
        Some(written) if written > version => Err(LocalError::NewerVersion),
        Some(1..) => serde_json::from_value(json)
            .map(Some)
            .map_err(LocalError::damaged),
        _ => Err(LocalError::Damaged("it has no version".into())),
    }
}

/// Replaces the file at `path` with `value`, creating its folder when needed. A failure at any step leaves either
/// the old file or the new one. The temporary files of earlier writes that the app did not live to finish are removed
/// first.
pub(crate) fn write<T: Serialize>(path: &Path, value: &T) -> Result<(), LocalError> {
    remove_dead_writes(path);
    stage(path, value)?.commit()?;
    Ok(())
}

/// Removes the file at `path`. One that is not there is removed already.
pub(crate) fn remove(path: &Path) -> Result<(), LocalError> {
    match fs::remove_file(path) {
        Err(error) if error.kind() != ErrorKind::NotFound => Err(error.into()),
        _ => Ok(()),
    }
}

/// When the file at `path` was last written. A missing file gives `None`.
pub(crate) fn written_at(path: &Path) -> Result<Option<SystemTime>, LocalError> {
    match fs::metadata(path).and_then(|file| file.modified()) {
        Ok(moment) => Ok(Some(moment)),
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error.into()),
    }
}

/// Writes `value` to a temporary file in the folder of `path`. Its `commit` flushes it to the disk, renames it over
/// `path` and flushes the folder; dropping it removes the temporary file.
fn stage<T: Serialize>(path: &Path, value: &T) -> io::Result<AtomicWriteFile> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    let mut json = serde_json::to_vec_pretty(value)?;
    json.push(b'\n');
    let mut file = AtomicWriteFile::open(path)?;
    file.write_all(&json)?;
    Ok(file)
}

/// How long a temporary file is left alone by a write: another instance of the app may still be writing it.
const STILL_WRITING: Duration = Duration::from_secs(60);

/// Removes the temporary files of `path` that writes left when the app stopped before their rename. One that cannot be
/// removed is logged, because it must not stop the write that follows.
fn remove_dead_writes(path: &Path) {
    let (Some(folder), Some(name)) = (path.parent(), path.file_name().and_then(|n| n.to_str()))
    else {
        return;
    };
    // The folder does not exist before the first write.
    let Ok(entries) = fs::read_dir(folder) else {
        return;
    };
    for entry in entries.flatten() {
        if is_temporary(name, &entry)
            && is_older_than(&entry, STILL_WRITING)
            && let Err(error) = fs::remove_file(entry.path())
        {
            log::warn!("What an unfinished write of {name} left was not removed: {error}");
        }
    }
}

/// Whether `entry` is a temporary file of the file `name`: `atomic-write-file` names them `.<file name>.` and six
/// letters or digits, beside the file.
fn is_temporary(name: &str, entry: &DirEntry) -> bool {
    (entry.file_name().to_str())
        .and_then(|entry| {
            entry
                .strip_prefix('.')?
                .strip_prefix(name)?
                .strip_prefix('.')
        })
        .is_some_and(|suffix| {
            suffix.len() == 6 && suffix.bytes().all(|byte| byte.is_ascii_alphanumeric())
        })
}

fn is_older_than(entry: &DirEntry, age: Duration) -> bool {
    let modified = entry.metadata().and_then(|metadata| metadata.modified());
    modified.is_ok_and(|modified| modified.elapsed().is_ok_and(|elapsed| elapsed > age))
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;
    use std::time::SystemTime;

    use serde::Deserialize;

    use super::*;

    #[derive(Debug, PartialEq, Serialize, Deserialize)]
    struct Note {
        version: u64,
        text: String,
    }

    fn note(text: &str) -> Note {
        Note {
            version: 1,
            text: text.into(),
        }
    }

    /// A folder holding `note.json` with the text "old", and the file's path.
    fn old_file() -> (tempfile::TempDir, PathBuf) {
        let folder = tempfile::tempdir().expect("a temporary folder");
        let path = folder.path().join("note.json");
        write(&path, &note("old")).expect("the old file is written");
        (folder, path)
    }

    fn read_note(path: &Path) -> Note {
        read(path, 1)
            .expect("the file reads")
            .expect("there is a file")
    }

    fn names_in(folder: &Path) -> Vec<String> {
        let mut names: Vec<String> = fs::read_dir(folder)
            .expect("the folder lists")
            .map(|entry| {
                entry
                    .expect("an entry")
                    .file_name()
                    .to_string_lossy()
                    .into()
            })
            .collect();
        names.sort();
        names
    }

    /// Sets the time of everything in `folder` back to before a write could still be at it.
    fn age_all(folder: &Path) {
        let past = SystemTime::now() - 2 * STILL_WRITING;
        for name in names_in(folder) {
            let file = fs::File::open(folder.join(name)).expect("it opens");
            file.set_modified(past).expect("its time is set");
        }
    }

    #[cfg(unix)]
    fn set_read_only(folder: &Path, read_only: bool) {
        use std::os::unix::fs::PermissionsExt;

        let mode = if read_only { 0o555 } else { 0o755 };
        fs::set_permissions(folder, fs::Permissions::from_mode(mode)).expect("the mode is set");
    }

    #[test]
    fn should_replace_the_file_when_the_write_completes() {
        let (folder, path) = old_file();

        write(&path, &note("new")).expect("the write succeeds");

        assert_eq!(read_note(&path), note("new"));
        assert_eq!(names_in(folder.path()), ["note.json"]);
    }

    #[test]
    #[cfg(unix)]
    fn should_leave_the_old_file_when_the_temporary_file_cannot_be_created() {
        let (folder, path) = old_file();
        set_read_only(folder.path(), true);

        let result = write(&path, &note("new"));

        set_read_only(folder.path(), false);
        assert!(result.is_err());
        assert_eq!(read_note(&path), note("old"));
        assert_eq!(names_in(folder.path()), ["note.json"]);
    }

    #[test]
    fn should_leave_the_old_file_when_the_write_stops_before_the_rename() {
        let (folder, path) = old_file();

        let staged = stage(&path, &note("new")).expect("the temporary file is written");
        let before_rename = read_note(&path);
        drop(staged);

        assert_eq!(before_rename, note("old"));
        assert_eq!(read_note(&path), note("old"));
        assert_eq!(names_in(folder.path()), ["note.json"]);
    }

    #[test]
    fn should_leave_the_old_file_and_write_again_after_a_crash_before_the_rename() {
        let (folder, path) = old_file();
        let staged = stage(&path, &note("lost")).expect("the temporary file is written");

        std::mem::forget(staged);

        assert_eq!(read_note(&path), note("old"));
        write(&path, &note("new")).expect("a later write succeeds");
        assert_eq!(read_note(&path), note("new"));
        assert_eq!(names_in(folder.path()).len(), 2, "it may be a live write");
        age_all(folder.path());
        write(&path, &note("newer")).expect("a later write succeeds");
        assert_eq!(names_in(folder.path()), ["note.json"]);
    }

    #[test]
    fn should_lose_no_write_when_two_instances_write_one_file() {
        let (folder, path) = old_file();

        std::thread::scope(|scope| {
            for text in ["one", "two"] {
                let path = &path;
                scope.spawn(move || {
                    for _ in 0..50 {
                        write(path, &note(text)).expect("the write succeeds");
                    }
                });
            }
        });

        assert_eq!(names_in(folder.path()), ["note.json"]);
    }

    #[test]
    fn should_write_when_a_leftover_cannot_be_removed() {
        let (folder, path) = old_file();
        fs::create_dir(folder.path().join(".note.json.AbC123")).expect("a folder");
        fs::write(folder.path().join(".note.json.AbC124"), "{}").expect("a leftover");
        age_all(folder.path());

        write(&path, &note("new")).expect("the write succeeds");

        assert_eq!(read_note(&path), note("new"));
        assert_eq!(names_in(folder.path()), [".note.json.AbC123", "note.json"]);
    }

    #[test]
    #[cfg(unix)]
    fn should_leave_the_old_file_when_the_rename_fails() {
        let (folder, path) = old_file();
        let staged = stage(&path, &note("new")).expect("the temporary file is written");
        set_read_only(folder.path(), true);

        let result = staged.commit();

        set_read_only(folder.path(), false);
        assert!(result.is_err());
        assert_eq!(read_note(&path), note("old"));
    }

    #[test]
    fn should_create_the_folder_on_the_first_write() {
        let folder = tempfile::tempdir().expect("a temporary folder");
        let path = folder.path().join("profiles/alice/note.json");

        write(&path, &note("new")).expect("the write succeeds");

        assert_eq!(read_note(&path), note("new"));
    }

    #[test]
    fn should_give_nothing_when_there_is_no_file() {
        let folder = tempfile::tempdir().expect("a temporary folder");

        let read = read::<Note>(&folder.path().join("note.json"), 1);

        assert_eq!(read.expect("the read succeeds"), None);
        assert!(names_in(folder.path()).is_empty());
    }

    #[test]
    fn should_refuse_a_damaged_file_and_leave_it_as_it_is() {
        for text in [
            "",
            r#"{"version": 1, "te"#,
            r#"{"version": 1}"#,
            r#"{"version": 0, "text": "a"}"#,
            r#"{"text": "a"}"#,
        ] {
            let (_folder, path) = old_file();
            fs::write(&path, text).expect("the file is written");

            let result = read::<Note>(&path, 1);

            assert!(matches!(result, Err(LocalError::Damaged(_))), "{text}");
            assert_eq!(fs::read_to_string(&path).expect("it is there"), text);
        }
    }

    #[test]
    fn should_refuse_a_file_from_a_newer_version_whatever_its_shape() {
        let (_folder, path) = old_file();
        fs::write(&path, r#"{"version": 2, "words": []}"#).expect("the file is written");

        let result = read::<Note>(&path, 1);

        assert!(matches!(result, Err(LocalError::NewerVersion)));
    }
}
