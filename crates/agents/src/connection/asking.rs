//! What an agent tells the person, and what it asks them.

use serde_json::json;
use strander_core::foundation::values::Id;
use tokio::time::timeout;

use super::{Caller, Connection, OpenFor};
use crate::actions::{self, AskPerson, GivenStatus, Refusal, ReportStatus};
use crate::sessions::AnswerState;

const MOST_CHOICES: usize = 6;

impl Connection {
    pub(super) async fn report(
        &self,
        caller: &Caller,
        says: ReportStatus,
    ) -> Result<String, Refusal> {
        let summary = actions::text("summary", &says.summary)?;
        let about = match &says.about {
            Some(about) => {
                let OpenFor { open, .. } = self.open().await;
                Some(actions::find_place(&self.records(&caller.app), open.as_ref(), about).await?)
            }
            None => None,
        };
        let is_finished = says.status == GivenStatus::Finished;
        self.with_session(caller, |session| {
            session.report(is_finished, summary, about)
        });
        self.apps.changed();
        Ok(json!({ "shown": true }).to_string())
    }

    pub(super) async fn ask(&self, caller: &Caller, asks: AskPerson) -> Result<String, Refusal> {
        let question = match (&asks.question, &asks.waiting_for) {
            (Some(question), None) => actions::text("question", question)?,
            (None, Some(id)) if asks.choices.is_none() => {
                let id = Id::parse(id)
                    .ok_or_else(|| Refusal::new("`waiting_for` is not the id of a question."))?;
                return self.wait_for_answer(caller, id).await;
            }
            _ => {
                return Err(Refusal::new(
                    "Give a `question`, or `waiting_for` alone to go on waiting for one.",
                ));
            }
        };
        if question.as_str().is_empty() {
            return Err(Refusal::new("`question` is empty."));
        }
        let choices = asks.choices.unwrap_or_default();
        if choices.len() > MOST_CHOICES {
            return Err(Refusal(format!("Give at most {MOST_CHOICES} choices.")));
        }
        let choices = choices
            .iter()
            .map(|choice| actions::line("choices", choice));
        let choices = choices.collect::<Result<_, _>>()?;
        let id = self
            .with_session(caller, |session| session.ask(question, choices))
            .ok_or_else(|| Refusal::new("Strander ended the connection."))?;
        self.apps.changed();
        self.wait_for_answer(caller, id).await
    }

    async fn wait_for_answer(&self, caller: &Caller, id: Id) -> Result<String, Refusal> {
        /// Takes the question back when the app stops to wait, and not when it only waited for as long as it can.
        struct Waiting<'a>(&'a Connection, &'a Caller, Option<Id>);
        impl Drop for Waiting<'_> {
            fn drop(&mut self) {
                if let Some(id) = self.2 {
                    self.0.with_session(self.1, |session| session.withdraw(id));
                    self.0.apps.changed();
                }
            }
        }

        let state = || {
            self.with_session(caller, |session| session.answer_to(id))
                .unwrap_or(AnswerState::Gone)
        };
        let mut version = self.apps.versions();
        let mut waiting = Waiting(self, caller, Some(id));
        let answered = version.wait_for(|_| state() != AnswerState::Open);
        // One that is still open then is late.
        timeout(self.patience, answered).await.ok();
        waiting.2 = None;
        drop(waiting);
        match state() {
            AnswerState::Answered(answer) => Ok(json!({ "answer": answer }).to_string()),
            AnswerState::Open => Ok(json!({
                "question": id,
                "answer": null,
                "note": "The person has not answered yet, and still sees the question. Call ask_person again, with the id in `question` as `waiting_for` and nothing else.",
            })
            .to_string()),
            AnswerState::Gone => Err(Refusal::new("The question is not open any more. Ask it again if you still need the answer.")),
        }
    }
}
