use super::{GivenAnswer, ProjectQuestion, QuestionDetails};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;

impl Records {
    /// Every question of `project`, open and decided, the newest first.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, and when the records cannot be read.
    pub async fn list_questions(
        &self,
        workspace: Id,
        project: Id,
    ) -> Result<Vec<ProjectQuestion>, RecordError> {
        self.on_disk(move |store| store.list_questions(workspace, project))
            .await
    }

    /// The question `id` of `project`.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace or the question not in the project, and when the records cannot be read.
    pub async fn read_question(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<ProjectQuestion, RecordError> {
        self.on_disk(move |store| store.read_question(workspace, project, id))
            .await
    }

    /// Asks the question `id`, perhaps with an answer to it that is suggested. A second call with the same ids gives the one
    /// that is there.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace or has not one of the tickets, when there are
    /// [`MOST_QUESTIONS`](super::MOST_QUESTIONS) there, and when the records cannot be read or written.
    pub async fn ask_question(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        details: QuestionDetails,
        suggestion: Option<GivenAnswer>,
    ) -> Result<ProjectQuestion, RecordError> {
        self.on_disk(move |store| store.ask_question(workspace, project, id, details, suggestion))
            .await
    }

    /// Changes what is asked, when the question still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the question does not exist there or was changed since, when it is decided and more than its labels would
    /// change, when the project has not one of the tickets, and when the records cannot be read or written.
    pub async fn change_question(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        revision: u32,
        details: QuestionDetails,
    ) -> Result<ProjectQuestion, RecordError> {
        self.on_disk(move |store| store.change_question(workspace, project, id, revision, details))
            .await
    }

    /// Suggests an answer in the place of the last one that was. It decides nothing.
    ///
    /// # Errors
    ///
    /// Fails when the question does not exist there, was changed since or is decided, and when the records cannot be read or
    /// written.
    pub async fn suggest_answer(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        revision: u32,
        answer: GivenAnswer,
    ) -> Result<ProjectQuestion, RecordError> {
        self.on_disk(move |store| store.suggest_answer(workspace, project, id, revision, answer))
            .await
    }

    /// Decides the question.
    ///
    /// # Errors
    ///
    /// Fails for an app whatever it says, and as [`Records::suggest_answer`] does.
    pub async fn decide_question(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        revision: u32,
        answer: GivenAnswer,
    ) -> Result<ProjectQuestion, RecordError> {
        self.on_disk(move |store| store.decide_question(workspace, project, id, revision, answer))
            .await
    }

    /// Opens a question again that was decided, and keeps what the decision was.
    ///
    /// # Errors
    ///
    /// Fails for an app, when the question does not exist there or was changed since, and when the records cannot be read or
    /// written.
    pub async fn reopen_question(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        revision: u32,
    ) -> Result<ProjectQuestion, RecordError> {
        self.on_disk(move |store| store.reopen_question(workspace, project, id, revision))
            .await
    }

    /// Deletes the question for good.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::reopen_question`] does.
    pub async fn delete_question(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_question(workspace, project, id, revision))
            .await
    }
}
