//! Programs that a test writes, to have them started.

use std::fs;
use std::path::Path;
use std::process::Command;

/// Puts a program at `path`. Another process writes it there: were it this one, a program that another test starts at the same
/// moment could hold the file open for writing, and Linux starts no such file ("Text file busy").
pub fn put_program(path: &Path, script: &str) {
    let draft = tempfile::NamedTempFile::new().unwrap();
    fs::write(draft.path(), script).unwrap();
    let mut install = Command::new("install");
    install.args(["-m", "755"]).args([draft.path(), path]);
    assert!(install.status().unwrap().success());
}
