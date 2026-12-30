//! Terminals with a real shell, the one of the account that runs the tests.
#![cfg(unix)]

use std::path::Path;
use std::sync::Arc;
use std::time::{Duration, Instant};

use serde_json::{from_value, json};
use strander_core::foundation::values::Id;
use strander_core::terminals::{Size, TerminalError, Terminals};
use tokio::time::timeout;

const WINDOW: &str = "main";
const LONG: Duration = Duration::from_secs(20);

fn id(last: u8) -> Id {
    Id::parse(&format!("0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e{last:02x}")).unwrap()
}

fn size(columns: u16, rows: u16) -> Size {
    Size {
        columns: from_value(json!(columns)).unwrap(),
        rows: from_value(json!(rows)).unwrap(),
    }
}

fn terminals(folder: &Path) -> Arc<Terminals> {
    Arc::new(Terminals::new(folder, false))
}

async fn write(terminals: &Terminals, id: Id, text: &str) {
    terminals.write(id, text.into()).await.unwrap();
}

/// Reads until the terminal shows `expected`. A line that is typed shows too, so a test looks for what only the answer has.
async fn read_until(terminals: &Terminals, id: Id, expected: &str) -> String {
    let mut shown = String::new();
    let read = timeout(LONG, async {
        while !shown.contains(expected) {
            let bytes = terminals.read(id).await.unwrap();
            assert!(!bytes.is_empty(), "the shell ended: {shown}");
            shown.push_str(&String::from_utf8_lossy(&bytes));
        }
    });
    let is_there = read.await.is_ok();
    assert!(is_there, "{expected:?} did not come: {shown}");
    shown
}

async fn read_to_end(terminals: &Terminals, id: Id) {
    let read = timeout(LONG, async {
        while !terminals.read(id).await.unwrap().is_empty() {}
    });
    read.await.expect("the shell ends");
}

#[tokio::test]
async fn should_run_the_line_that_a_terminal_starts_with_and_go_on() {
    let folder = tempfile::tempdir().unwrap();
    let terminals = terminals(folder.path());
    let line = Some("echo \"fi\"\"rst\"".to_owned());
    terminals
        .open(id(1), WINDOW, size(80, 24), None, line)
        .await
        .unwrap();

    read_until(&terminals, id(1), "first").await;

    write(&terminals, id(1), "echo \"seco\"\"nd\"\n").await;
    read_until(&terminals, id(1), "second").await;
    terminals.close(id(1));
}

#[tokio::test]
async fn should_run_the_shell_in_the_folder_with_a_terminal_and_letters_of_every_language() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().canonicalize().unwrap();
    let terminals = terminals(&path);
    terminals
        .open(id(1), WINDOW, size(97, 31), None, None)
        .await
        .unwrap();

    write(
        &terminals,
        id(1),
        "echo \"in=$(pwd -P)=\" \"on=$(stty size)=\" \"as=$TERM=$TERM_PROGRAM=$LC_CTYPE=\"\n",
    )
    .await;
    let shown = read_until(&terminals, id(1), "UTF-8=").await;

    assert!(shown.contains("on=31 97="), "{shown}");
    assert!(shown.contains("as=xterm-256color=Strander="), "{shown}");
    let name = path.file_name().unwrap().to_str().unwrap();
    let shown: String = shown.split_whitespace().collect();
    assert!(shown.contains(&format!("{name}=on=")), "{shown}");
    terminals.close(id(1));
}

#[tokio::test]
async fn should_start_in_the_folder_it_is_opened_in_while_that_is_there() {
    let home = tempfile::tempdir().unwrap();
    let codebase = tempfile::tempdir().unwrap();
    let terminals = terminals(home.path());

    for (number, folder, starts_in) in [
        (1, codebase.path().to_owned(), codebase.path()),
        (2, codebase.path().join("gone"), home.path()),
    ] {
        (terminals
            .open(id(number), WINDOW, size(200, 24), Some(folder), None)
            .await)
            .unwrap();
        write(&terminals, id(number), "echo \"in=$(pwd -P)=\"\n").await;
        let starts_in = starts_in.canonicalize().unwrap();
        let expected = format!("in={}=", starts_in.to_str().unwrap());
        read_until(&terminals, id(number), &expected).await;
        terminals.close(id(number));
    }
}

#[tokio::test]
async fn should_tell_a_program_of_a_new_size() {
    let folder = tempfile::tempdir().unwrap();
    let terminals = terminals(folder.path());
    terminals
        .open(id(1), WINDOW, size(80, 24), None, None)
        .await
        .unwrap();

    terminals.resize(id(1), size(120, 40)).await.unwrap();
    write(&terminals, id(1), "echo \"on=$(stty size)=\"\n").await;

    read_until(&terminals, id(1), "on=40 120=").await;
    terminals.close(id(1));
}

#[tokio::test]
async fn should_end_with_the_shell_also_when_it_leaves_a_program_behind() {
    let folder = tempfile::tempdir().unwrap();
    let terminals = terminals(folder.path());
    terminals
        .open(id(1), WINDOW, size(80, 24), None, None)
        .await
        .unwrap();

    write(&terminals, id(1), "(trap '' HUP; sleep 5) &\n").await;
    write(&terminals, id(1), "exit\n").await;
    // Bash and zsh warn of the program at the first try.
    write(&terminals, id(1), "exit\n").await;
    let start = Instant::now();
    read_to_end(&terminals, id(1)).await;

    assert!(start.elapsed() < Duration::from_secs(4));
    let after = terminals.write(id(1), "echo\n".into()).await;
    assert!(matches!(after, Err(TerminalError::NotFound)));
}

#[tokio::test]
async fn should_never_run_a_line_that_is_half_typed_when_it_is_closed() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().canonicalize().unwrap();
    let terminals = terminals(&path);
    for turn in 1..=5 {
        terminals
            .open(id(turn), WINDOW, size(80, 24), None, None)
            .await
            .unwrap();
        write(&terminals, id(turn), "echo rea\"\"dy\n").await;
        read_until(&terminals, id(turn), "ready").await;

        write(&terminals, id(turn), "touch ran").await;
        read_until(&terminals, id(turn), "ran").await;
        terminals.close(id(turn));
    }

    tokio::time::sleep(Duration::from_secs(1)).await;
    assert!(!path.join("ran").exists());
}

#[tokio::test]
async fn should_end_the_shell_and_its_program_when_it_is_closed() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().canonicalize().unwrap();
    let terminals = terminals(&path);
    // The second shell does not listen when it is told to end.
    for (turn, first) in [(1, ""), (2, "trap '' HUP\n")] {
        terminals
            .open(id(turn), WINDOW, size(80, 24), None, None)
            .await
            .unwrap();
        write(&terminals, id(turn), first).await;
        write(&terminals, id(turn), "echo $$ > shell; echo sto\"\"red\n").await;
        read_until(&terminals, id(turn), "stored").await;
        let shell = std::fs::read_to_string(path.join("shell")).unwrap();

        terminals.close(id(turn));

        let start = Instant::now();
        while is_running(shell.trim()) {
            assert!(start.elapsed() < Duration::from_secs(6), "{turn} runs on");
            tokio::time::sleep(Duration::from_millis(50)).await;
        }
        let read = terminals.read(id(turn)).await;
        assert!(matches!(read, Err(TerminalError::NotFound)));
    }
}

#[tokio::test]
async fn should_read_on_after_it_is_closed_so_that_no_program_waits_to_write() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().canonicalize().unwrap();
    let terminals = terminals(&path);
    terminals
        .open(id(1), WINDOW, size(80, 24), None, None)
        .await
        .unwrap();
    // It is more than a terminal holds by itself, and is written once nobody asks for it any more.
    let typed = "trap '' HUP; echo rea\"\"dy; sleep 0.5; head -c 300000 /dev/zero; touch written\n";
    write(&terminals, id(1), typed).await;
    read_until(&terminals, id(1), "ready").await;

    terminals.close(id(1));

    // One that does not end by itself is ended after two seconds, so the shell has to be done before.
    let start = Instant::now();
    while !path.join("written").exists() {
        assert!(start.elapsed() < Duration::from_secs(6), "it still waits");
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
}

fn is_running(process: &str) -> bool {
    let answer = std::process::Command::new("kill")
        .args(["-0", process])
        .output();
    answer.unwrap().status.success()
}

fn programs(terminals: &Terminals) -> Vec<Option<String>> {
    let running = terminals.running().into_iter();
    running.map(|one| one.program).collect()
}

#[tokio::test]
async fn should_tell_where_each_program_runs() {
    let home = tempfile::tempdir().unwrap();
    let codebase = home.path().join("shop");
    std::fs::create_dir(&codebase).unwrap();
    let terminals = terminals(home.path());
    for (number, window, folder) in [
        (2, "window-2", None),
        (1, WINDOW, Some(codebase)),
        (3, WINDOW, None),
    ] {
        (terminals
            .open(id(number), window, size(80, 24), folder, None)
            .await)
            .unwrap();
        // The last one only waits at its prompt.
        let typed = if number == 3 { "" } else { "sleep 60\n" };
        write(&terminals, id(number), "echo rea\"\"dy\n").await;
        read_until(&terminals, id(number), "ready").await;
        write(&terminals, id(number), typed).await;
    }

    let sleep = || Some("sleep".to_owned());
    let start = Instant::now();
    while programs(&terminals) != [sleep(), sleep()] {
        assert!(start.elapsed() < LONG, "{:?}", terminals.running());
        tokio::time::sleep(Duration::from_millis(20)).await;
    }

    let places: Vec<_> = (terminals.running().into_iter())
        .map(|one| (one.id, one.window, one.folder))
        .collect();
    assert_eq!(
        places,
        [
            (id(1), WINDOW.to_owned(), Some("shop".to_owned())),
            (id(2), "window-2".to_owned(), None),
        ]
    );
    assert_eq!(terminals.window_of(id(2)).as_deref(), Some("window-2"));
    terminals.close_all_of("window-2");
    assert_eq!(terminals.window_of(id(2)), None);
    terminals.close_all_of(WINDOW);
}

#[tokio::test]
async fn should_know_whether_a_program_runs() {
    let folder = tempfile::tempdir().unwrap();
    let terminals = terminals(folder.path());
    assert!(terminals.running().is_empty());
    terminals
        .open(id(1), WINDOW, size(80, 24), None, None)
        .await
        .unwrap();
    write(&terminals, id(1), "echo rea\"\"dy\n").await;
    read_until(&terminals, id(1), "ready").await;

    assert!(terminals.running().is_empty());
    for (typed, expected) in [("", false), ("sleep 60\n", true), ("\u{3}", false)] {
        write(&terminals, id(1), typed).await;
        let start = Instant::now();
        // The shell has the name until the program has started in its place.
        let named = if expected {
            vec![Some("sleep".into())]
        } else {
            Vec::new()
        };
        while programs(&terminals) != named {
            assert!(start.elapsed() < LONG, "after {typed:?}");
            tokio::time::sleep(Duration::from_millis(20)).await;
            // A program that has only just the terminal can miss the first one.
            if typed == "\u{3}" {
                write(&terminals, id(1), typed).await;
            }
        }
    }
    terminals.close(id(1));
}

#[tokio::test]
async fn should_open_one_terminal_for_an_id_and_twenty_at_most() {
    let folder = tempfile::tempdir().unwrap();
    let terminals = terminals(folder.path());
    for last in 1..=20 {
        terminals
            .open(id(last), WINDOW, size(80, 24), None, None)
            .await
            .unwrap();
    }

    let again = terminals
        .open(id(1), WINDOW, size(80, 24), None, None)
        .await;
    let another = terminals
        .open(id(21), WINDOW, size(80, 24), None, None)
        .await;
    terminals.close_all_of(WINDOW);
    let after = terminals
        .open(id(21), WINDOW, size(80, 24), None, None)
        .await;

    assert!(again.is_ok());
    assert!(matches!(another, Err(TerminalError::TooMany)));
    assert!(after.is_ok());
    terminals.close_all_of(WINDOW);
}

#[tokio::test]
async fn should_end_the_terminals_of_one_window_and_leave_those_of_another() {
    let folder = tempfile::tempdir().unwrap();
    let terminals = terminals(folder.path());
    for (last, window) in [(1, WINDOW), (2, "window-2")] {
        let opened = terminals
            .open(id(last), window, size(80, 24), None, None)
            .await;
        opened.unwrap();
    }

    terminals.close_all_of("window-2");

    let after = async |last| terminals.resize(id(last), size(90, 24)).await;
    assert!(after(1).await.is_ok());
    assert!(matches!(after(2).await, Err(TerminalError::NotFound)));
    terminals.close_all_of(WINDOW);
}
