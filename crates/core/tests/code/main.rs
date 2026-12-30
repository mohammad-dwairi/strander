//! The code of a codebase, on a real disk and with real programs. The tests are in the folders of what they prove, `src/code`.

mod files;
#[cfg(unix)]
mod git;
#[cfg(unix)]
mod github;
#[cfg(unix)]
mod program;
