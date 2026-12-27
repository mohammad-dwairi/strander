//! The files that are attached to tickets, kept in a real folder.

use std::fs;
use std::path::{Path, PathBuf};

use serde_json::{from_value, json};
use strander_core::records::{
    MOST_ATTACHMENTS, MOST_BYTES, RecordError, Records, Ticket, TicketSpot, TrackerAt, TrackerKey,
};
use strander_core::values::{Id, Line};

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;
const TRACKER: usize = 0xc1;
const STORY: usize = 1;
const OTHER: usize = 2;
const FILE: usize = 0xd1;

fn id(last: usize) -> Id {
    Id::parse(&format!("0193b5e2-7c4a-7d3e-9f21-{last:012x}")).unwrap()
}

fn at() -> TrackerAt {
    TrackerAt {
        workspace_id: id(WORKSPACE),
        project_id: id(PROJECT),
        id: id(TRACKER),
    }
}

struct Kept {
    folder: tempfile::TempDir,
    records: Records,
}

impl Kept {
    /// A tracker with two tickets.
    async fn new() -> Self {
        let folder = tempfile::tempdir().unwrap();
        let records = Records::new(&folder.path().join("data"));
        let name = Line::parse("Acme").unwrap();
        (records.create_workspace(id(WORKSPACE), name).await).unwrap();
        let details = from_value(json!({"name": "Checkout", "description": ""})).unwrap();
        let project = records.create_project(id(WORKSPACE), id(PROJECT), details);
        project.await.unwrap();
        let details = from_value(json!({"name": "Work", "usesSprints": false})).unwrap();
        let tracker = records.create_tracker(at(), TrackerKey::parse("PAY").unwrap(), details);
        tracker.await.unwrap();
        for ticket in [STORY, OTHER] {
            let start = json!({"kind": "story", "title": "Pay", "partOf": null});
            let start = from_value(start).unwrap();
            let last = TicketSpot { before_id: None };
            (records
                .create_ticket(at(), id(ticket), start, vec![], last)
                .await)
                .unwrap();
        }
        Self { folder, records }
    }

    /// A file of the person, outside Strander.
    fn file(&self, name: &str, bytes: &[u8]) -> PathBuf {
        let path = self.folder.path().join(name);
        fs::write(&path, bytes).unwrap();
        path
    }

    fn data(&self, path: &str) -> PathBuf {
        self.folder.path().join("data").join(path)
    }

    /// What is in Strander's own folder of copies.
    fn copies(&self) -> usize {
        fs::read_dir(self.data("attachments")).map_or(0, Iterator::count)
    }

    async fn attach(&self, ticket: usize, new: usize, from: &Path) -> Result<Ticket, RecordError> {
        let ticket = (self.records).attach_file(at(), id(ticket), id(new), from.into());
        ticket.await
    }

    async fn lend(&self) -> Result<PathBuf, RecordError> {
        (self.records.lend_attachment(at(), id(STORY), id(FILE))).await
    }

    async fn save(&self, to: &Path) -> Result<(), RecordError> {
        (self
            .records
            .save_attachment(at(), id(STORY), id(FILE), to.into()))
        .await
    }
}

#[tokio::test]
async fn should_keep_a_copy_of_its_own() {
    let kept = Kept::new().await;
    let offer = kept.file("Offer für Mai.pdf", b"400 ms");

    let ticket = kept.attach(STORY, FILE, &offer).await.unwrap();
    let again = kept.attach(STORY, FILE, &offer).await.unwrap();

    assert_eq!(again, ticket);
    assert_eq!(
        ticket.summary.revision, 1,
        "what is typed meanwhile stays valid"
    );
    let [attachment] = &ticket.attachments[..] else {
        panic!("{:?}", ticket.attachments);
    };
    assert_eq!(attachment.name.as_str(), "Offer für Mai.pdf");
    assert_eq!((attachment.size, attachment.can_open), (6, true));

    // The file of the person can go, also until the next launch.
    fs::remove_file(offer).unwrap();
    let next = Records::new(&kept.data(""));
    assert_eq!(next.read_ticket(at(), id(STORY)).await.unwrap(), ticket);
    let to = kept.folder.path().join("saved.pdf");
    fs::write(&to, "a longer text that is replaced").unwrap();
    kept.save(&to).await.unwrap();
    assert_eq!(fs::read(to).unwrap(), b"400 ms");
    assert_eq!(kept.copies(), 1);
}

#[tokio::test]
async fn should_refuse_what_it_cannot_keep() {
    let kept = Kept::new().await;
    let large = kept.file("film.mov", b"");
    let file = fs::File::options().write(true).open(&large).unwrap();
    file.set_len(u64::from(MOST_BYTES) + 1).unwrap();
    assert_eq!(
        kept.attach(STORY, FILE, &large).await,
        Err(RecordError::AttachmentTooLarge)
    );

    let folder = kept.folder.path().join("Notes.app");
    fs::create_dir(&folder).unwrap();
    let gone = kept.folder.path().join("gone.txt");
    let mut refused = vec![folder, gone];
    #[cfg(unix)]
    refused.push("/dev/zero".into());
    for path in refused {
        let refused = kept.attach(STORY, FILE, &path).await;
        assert_eq!(refused, Err(RecordError::AttachmentUnreadable), "{path:?}");
    }

    let file = kept.file("a.txt", b"a");
    for new in 0..MOST_ATTACHMENTS {
        kept.attach(STORY, FILE + new, &file).await.unwrap();
    }
    let more = kept.attach(STORY, FILE + MOST_ATTACHMENTS, &file).await;
    assert_eq!(more, Err(RecordError::TooManyAttachments));
    // An id is that of one file alone, and nothing is written over it.
    fs::write(&file, "b").unwrap();
    let taken = kept.attach(OTHER, FILE, &file).await;
    assert_eq!(taken, Err(RecordError::AttachmentNotFound));
    assert_eq!(
        fs::read(kept.data("attachments").join(id(FILE).to_string())).unwrap(),
        b"a"
    );
    assert_eq!(kept.copies(), MOST_ATTACHMENTS, "nothing half done stays");
}

#[tokio::test]
async fn should_give_other_apps_a_file_that_can_only_be_read() {
    let kept = Kept::new().await;
    let offer = kept.file("Offer.pdf", b"400 ms");
    kept.attach(STORY, FILE, &offer).await.unwrap();

    kept.lend().await.unwrap();
    let lent = kept.lend().await.unwrap();

    assert_eq!(lent.file_name().unwrap(), "Offer.pdf");
    assert_eq!(fs::read(&lent).unwrap(), b"400 ms");
    assert!(fs::metadata(&lent).unwrap().permissions().readonly());

    // The next launch removes it, and what was never finished, and nothing else.
    let part = kept.data("attachments/half.part");
    fs::write(&part, "4").unwrap();
    let next = Records::new(&kept.data(""));
    next.read_ticket(at(), id(STORY)).await.unwrap();
    assert!(!lent.exists() && !part.exists());
    assert_eq!(kept.copies(), 1);
}

#[tokio::test]
async fn should_never_open_a_program() {
    let kept = Kept::new().await;
    let script = kept.file("run.command", b"#!/bin/sh");

    let ticket = kept.attach(STORY, FILE, &script).await.unwrap();

    assert!(!ticket.attachments[0].can_open);
    assert_eq!(kept.lend().await, Err(RecordError::AttachmentNotOpened));
    let to = kept.folder.path().join("saved.command");
    kept.save(&to).await.unwrap();
    assert_eq!(fs::read(to).unwrap(), b"#!/bin/sh");
}

#[tokio::test]
async fn should_save_over_none_of_its_own_files() {
    let kept = Kept::new().await;
    let file = kept.file("a.txt", b"a");
    kept.attach(STORY, FILE, &file).await.unwrap();
    let before = fs::read(kept.data("strander.db")).unwrap();
    let mut own = vec![kept.data("strander.db"), kept.data("new.txt")];
    #[cfg(unix)]
    {
        let link = kept.folder.path().join("link.txt");
        std::os::unix::fs::symlink(kept.data("strander.db"), &link).unwrap();
        own.push(link);
    }

    for to in own {
        let refused = kept.save(&to).await;
        assert_eq!(refused, Err(RecordError::AttachmentNotSaved), "{to:?}");
    }
    let nowhere = kept.save(&kept.folder.path().join("no/folder.txt")).await;
    assert_eq!(nowhere, Err(RecordError::AttachmentNotSaved));

    assert_eq!(fs::read(kept.data("strander.db")).unwrap(), before);
    assert!(!kept.data("new.txt").exists());
}

#[tokio::test]
async fn should_say_when_its_copy_is_gone() {
    let kept = Kept::new().await;
    let file = kept.file("a.txt", b"a");
    kept.attach(STORY, FILE, &file).await.unwrap();
    fs::remove_dir_all(kept.data("attachments")).unwrap();

    assert_eq!(kept.lend().await, Err(RecordError::AttachmentMissing));
    let deleted = (kept.records).delete_attachment(at(), id(STORY), id(FILE));
    assert_eq!(deleted.await.unwrap().attachments, []);
}

/// The bytes go with the attachment, the ticket, the tracker and the project, and the name leaves the database too.
#[tokio::test]
async fn should_delete_a_file_for_good() {
    for what in ["attachment", "ticket", "tracker", "project"] {
        let kept = Kept::new().await;
        let file = kept.file("Secret offer.txt", b"a");
        kept.attach(STORY, FILE, &file).await.unwrap();
        kept.lend().await.unwrap();
        let records = &kept.records;

        match what {
            "attachment" => {
                let deleted = records.delete_attachment(at(), id(STORY), id(FILE));
                assert_eq!(deleted.await.unwrap().attachments, []);
            }
            "ticket" => records.delete_ticket(at(), id(STORY), 1).await.unwrap(),
            "tracker" => records.delete_tracker(at(), 1).await.unwrap(),
            _ => (records.delete_project(id(WORKSPACE), id(PROJECT), 1).await).unwrap(),
        }

        assert_eq!(kept.copies(), 0, "{what}");
        assert!(
            !kept
                .data("opened-attachments")
                .join(id(FILE).to_string())
                .exists()
        );
        let Kept { folder, records } = kept;
        drop(records);
        let database = fs::read(folder.path().join("data/strander.db")).unwrap();
        let has_it = database.windows(12).any(|bytes| bytes == b"Secret offer");
        assert!(!has_it, "{what}");
    }
}

/// A file that cannot be removed now is removed later, and the person is not stopped.
#[cfg(unix)]
#[tokio::test]
async fn should_remove_a_file_later_when_it_cannot_now() {
    use std::os::unix::fs::PermissionsExt;
    let kept = Kept::new().await;
    let file = kept.file("a.txt", b"a");
    kept.attach(STORY, FILE, &file).await.unwrap();
    kept.attach(STORY, FILE + 1, &file).await.unwrap();
    let mode = |mode| {
        fs::set_permissions(kept.data("attachments"), fs::Permissions::from_mode(mode)).unwrap();
    };
    let delete = async |file| {
        let deleted = (kept.records).delete_attachment(at(), id(STORY), id(file));
        deleted.await.unwrap()
    };

    mode(0o500);
    assert_eq!(delete(FILE).await.attachments.len(), 1);
    assert_eq!(kept.copies(), 2);
    mode(0o700);
    delete(FILE + 1).await;

    assert_eq!(kept.copies(), 0);
}
