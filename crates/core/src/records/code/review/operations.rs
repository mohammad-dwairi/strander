use super::{Review, ReviewAt, ReviewSpot};
use crate::foundation::values::{Id, Text};
use crate::records::RecordError;
use crate::records::Records;
use crate::records::people::CommentText;

impl Records {
    /// What the person wants to say of a pull request, which can be nothing yet.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, and when the records cannot be read.
    pub async fn read_review(&self, at: ReviewAt) -> Result<Review, RecordError> {
        self.on_disk(move |store| store.read_review(&at)).await
    }

    /// Writes the summary of a review, over the one with `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, when the summary was written since, and when the records cannot be read or written.
    pub async fn write_summary(
        &self,
        at: ReviewAt,
        revision: u32,
        summary: Text<20_000>,
    ) -> Result<Review, RecordError> {
        self.on_disk(move |store| store.write_summary(&at, revision, summary))
            .await
    }

    /// Adds the comment `id` to a review. A second call with the same ids changes nothing.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, when the review has [`MOST_REVIEW_COMMENTS`](super::MOST_REVIEW_COMMENTS) already, and when the records cannot be read or written.
    pub async fn add_review_comment(
        &self,
        at: ReviewAt,
        id: Id,
        spot: ReviewSpot,
        text: CommentText,
    ) -> Result<Review, RecordError> {
        self.on_disk(move |store| store.add_review_comment(&at, id, spot, text))
            .await
    }

    /// Changes the comment `id` of a review.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, when the comment is not there or was changed since, and when the records cannot be read or written.
    pub async fn change_review_comment(
        &self,
        at: ReviewAt,
        id: Id,
        revision: u32,
        text: CommentText,
    ) -> Result<Review, RecordError> {
        self.on_disk(move |store| store.change_review_comment(&at, id, revision, text))
            .await
    }

    /// Deletes the comment `id` of a review for good.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, when the comment is not there or was changed since, and when the records cannot be read or written.
    pub async fn delete_review_comment(
        &self,
        at: ReviewAt,
        id: Id,
        revision: u32,
    ) -> Result<Review, RecordError> {
        self.on_disk(move |store| store.delete_review_comment(&at, id, revision))
            .await
    }

    /// Forgets the comments `sent` of a review and its summary, because they are on GitHub now. Each is named with the
    /// revision that was sent: what somebody changed on its way there stays, to be sent too.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, and when the records cannot be read or written.
    pub async fn review_sent(
        &self,
        at: ReviewAt,
        sent: Vec<(Id, u32)>,
        summary: Option<u32>,
    ) -> Result<Review, RecordError> {
        self.on_disk(move |store| store.review_sent(&at, &sent, summary))
            .await
    }
}
