//! What a program that has a terminal is called, for the person who started it.

use std::path::Path;

use crate::foundation::values::turns_direction;

/// The longest name, in letters.
const LONGEST: usize = 60;

/// The name of the process, as it gives it itself. Nothing when the system does not tell, as of a program of somebody else.
pub(super) fn name(process: i32) -> Option<String> {
    first_argument(process)
        .and_then(|first| short(&first))
        .or_else(|| short(&system_name(process)?))
}

/// What the program was started as, without its folder. The name of its file would not do: that of Claude Code is the number
/// of its version. A program can change it, and write what it does there.
fn short(first: &[u8]) -> Option<String> {
    let first = String::from_utf8_lossy(first);
    // A folder can have a space in its name. What a program wrote there itself is no file, and can name others after a space.
    let path = if Path::new(&*first).is_file() {
        &*first
    } else {
        first.split(' ').next().unwrap_or_default()
    };
    let start = path.rfind('/').map_or(0, |at| at + 1);
    let name: String = first[start..]
        .chars()
        .filter(|sign| !sign.is_control() && !turns_direction(*sign))
        .take(LONGEST)
        .collect();
    // A login shell has a dash before its name.
    let name = name.trim().trim_start_matches('-');
    (!name.is_empty()).then(|| name.to_owned())
}

#[cfg(target_os = "macos")]
fn first_argument(process: i32) -> Option<Vec<u8>> {
    let mut query = [libc::CTL_KERN, libc::KERN_PROCARGS2, process];
    // The Mac cuts off what does not fit, and the start is all that is wanted.
    let mut bytes = vec![0_u8; 16 * 1024];
    let mut length = bytes.len();
    // SAFETY: the query has the three numbers that it says, and the answer is at most as long as `length` says.
    let answer = unsafe {
        libc::sysctl(
            query.as_mut_ptr(),
            3,
            bytes.as_mut_ptr().cast(),
            &raw mut length,
            std::ptr::null_mut(),
            0,
        )
    };
    if answer != 0 {
        return None;
    }
    bytes.truncate(length);
    first_of(&bytes)
}

/// The first argument in what the Mac says of a process: how many there are, the path of the program, zeros, and then each one
/// up to a zero.
#[cfg(any(target_os = "macos", test))]
fn first_of(bytes: &[u8]) -> Option<Vec<u8>> {
    let rest = bytes.get(4..)?;
    let rest = &rest[rest.iter().position(|byte| *byte == 0)?..];
    let rest = &rest[rest.iter().position(|byte| *byte != 0)?..];
    rest.split(|byte| *byte == 0).next().map(<[u8]>::to_vec)
}

#[cfg(target_os = "macos")]
fn system_name(process: i32) -> Option<Vec<u8>> {
    let mut bytes = vec![0_u8; 256];
    // SAFETY: the name is at most as long as the length that is given.
    let length = unsafe { libc::proc_name(process, bytes.as_mut_ptr().cast(), 256) };
    bytes.truncate(usize::try_from(length).ok()?);
    Some(bytes)
}

#[cfg(not(target_os = "macos"))]
fn first_argument(process: i32) -> Option<Vec<u8>> {
    let all = std::fs::read(format!("/proc/{process}/cmdline")).ok()?;
    all.split(|byte| *byte == 0).next().map(<[u8]>::to_vec)
}

#[cfg(not(target_os = "macos"))]
fn system_name(process: i32) -> Option<Vec<u8>> {
    std::fs::read(format!("/proc/{process}/comm")).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_name_a_program_as_it_was_started_without_its_folder() {
        for (first, expected) in [
            ("claude", Some("claude")),
            ("/opt/homebrew/bin/node", Some("node")),
            ("-zsh", Some("zsh")),
            ("npm run dev/all", Some("npm run dev/all")),
            (
                "/usr/sbin/nginx: master of /etc/x",
                Some("nginx: master of /etc/x"),
            ),
            ("a\u{202e}b\n\u{1b}[31mc", Some("ab[31mc")),
            ("", None),
            ("/bin/", None),
        ] {
            assert_eq!(short(first.as_bytes()).as_deref(), expected, "{first:?}");
        }
        assert_eq!(short("é".repeat(100).as_bytes()), Some("é".repeat(LONGEST)));
    }

    #[test]
    fn should_name_a_program_in_a_folder_with_a_space_in_its_name() {
        let folder = tempfile::tempdir().unwrap();
        let folder = folder.path().join("Application Support");
        std::fs::create_dir(&folder).unwrap();
        let program = folder.join("my tool");
        std::fs::write(&program, "").unwrap();

        let named = short(program.to_str().unwrap().as_bytes());

        assert_eq!(named.as_deref(), Some("my tool"));
    }

    #[test]
    fn should_find_the_first_argument_in_what_a_mac_says() {
        let said = b"\x02\0\0\0/Users/ada/versions/2.1.3\0\0\0\0claude\0--resume\0HOME=/";

        assert_eq!(first_of(said), Some(b"claude".to_vec()));
        assert_eq!(first_of(b"\x01\0"), None);
        assert_eq!(first_of(b"\x01\0\0\0/bin/ls"), None);
    }
}
