use super::{AnswerChange, DocumentComment, Words};
use crate::foundation::values::Id;
use crate::records::content::item::DocumentAt;
use crate::records::people::CommentText;
use crate::records::{RecordError, Records};

impl Records {
    /// What was said about a document, the first comment first.
    ///
    /// # Errors
    ///
    /// Fails when there is no such document in that place, and when the records cannot be read.
    pub async fn list_document_comments(
        &self,
        at: DocumentAt,
    ) -> Result<Vec<DocumentComment>, RecordError> {
        self.on_disk(move |store| store.list_document_comments(at))
            .await
    }

    /// The same for an app, and notes that it read those that are open.
    ///
    /// # Errors
    ///
    /// Fails when there is no such document in that place, and when the records cannot be written.
    pub async fn read_document_comments(
        &self,
        at: DocumentAt,
    ) -> Result<Vec<DocumentComment>, RecordError> {
        self.on_disk(move |store| store.read_document_comments(at))
            .await
    }

    /// Adds a comment about words of a document, or about all of it.
    ///
    /// # Errors
    ///
    /// Fails when there is no such document in that place or it has too many, and when the records cannot be written.
    pub async fn comment_on_document(
        &self,
        at: DocumentAt,
        id: Id,
        words: Option<Words>,
        text: CommentText,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.comment_on_document(at, id, words, text))
            .await
    }

    /// Answers a comment, with words or with what was changed in the document for it. What the person says in one that is closed
    /// opens it again.
    ///
    /// # Errors
    ///
    /// Fails when the document has no such comment, when an app answers one that is closed, and when the records cannot be
    /// written.
    pub async fn answer_document_comment(
        &self,
        at: DocumentAt,
        id: Id,
        text: Option<CommentText>,
        change: Option<AnswerChange>,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.answer_document_comment(at, id, text, change))
            .await
    }

    /// Closes a comment, or opens it again.
    ///
    /// # Errors
    ///
    /// Fails when the document has no such comment, and when the records cannot be written.
    pub async fn close_document_comment(
        &self,
        at: DocumentAt,
        id: Id,
        is_closed: bool,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.close_document_comment(at, id, is_closed))
            .await
    }

    /// Deletes a comment with its answers.
    ///
    /// # Errors
    ///
    /// Fails when the document has no such comment, and when the records cannot be written.
    pub async fn delete_document_comment(&self, at: DocumentAt, id: Id) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_document_comment(at, id))
            .await
    }

    /// Notes that the person looked at what was answered.
    ///
    /// # Errors
    ///
    /// Fails when there is no such document in that place, and when the records cannot be written.
    pub async fn note_answers_seen(&self, at: DocumentAt) -> Result<(), RecordError> {
        self.on_disk(move |store| store.note_answers_seen(at)).await
    }
}
