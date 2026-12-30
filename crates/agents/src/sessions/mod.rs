//! What each app that is connected is doing, for the person to see, and the questions that it asked them.

use serde::{Deserialize, Serialize};
use strander_core::foundation::values::{Id, Line, Text};
use strander_core::records::AppName;
use time::OffsetDateTime;
use ts_rs::TS;

use crate::actions::WorkPlace;

/// An app at work, or one of its agents, as the page shows it.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Agent {
    #[ts(type = "string")]
    pub id: Id,
    /// Its name, and that of the agent when it gives one, as "Claude Code (Tester)".
    #[ts(type = "string")]
    pub app: AppName,
    pub status: AgentStatus,
    /// When it did something last. Without a word for a while it is quiet, whatever it does elsewhere.
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub at: OffsetDateTime,
    /// What it worked on last.
    pub about: Option<WorkPlace>,
    /// What it says that it does or did, in its own words.
    #[ts(type = "string | null")]
    pub summary: Option<Text<500>>,
    /// What the person answered last, until it goes on.
    pub answered: Option<Answered>,
    /// Whether it is still connected.
    pub is_here: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(tag = "is", rename_all = "lowercase")]
#[ts(export)]
pub enum AgentStatus {
    Working,
    /// It waits for the person.
    Asking {
        question: Question,
    },
    /// Because it said so.
    Finished,
}

/// Something that an agent wants to know from the person.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[ts(export)]
pub struct Question {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "string")]
    pub text: Text<1000>,
    /// The answers to choose from. There can be none, and the person can always write another one.
    #[ts(type = "string[]")]
    pub choices: Vec<Line<200>>,
}

/// A question that the person answered, with what they said.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[ts(export)]
pub struct Answered {
    #[ts(type = "string")]
    pub question: Text<1000>,
    #[ts(type = "string")]
    pub answer: Line<2000>,
}

/// What the person answers.
#[derive(Debug, Clone, PartialEq, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Answer {
    #[ts(type = "string")]
    pub question_id: Id,
    #[ts(type = "string")]
    pub text: Line<2000>,
}

/// An app that is connected, or that finished before it went.
#[derive(Debug)]
pub(crate) struct Session {
    pub(crate) agent: Agent,
    /// The connection that it comes by, which several agents of one app can share.
    pub(crate) connection: Id,
    /// Whether the person sees it, which they do from the first thing it does.
    pub(crate) is_shown: bool,
    /// The answer to the last question.
    answered: Option<Answer>,
}

/// How far a question is.
#[derive(Debug, PartialEq)]
pub(crate) enum AnswerState {
    Open,
    Answered(Line<2000>),
    /// It was not asked here, or it was taken back.
    Gone,
}

impl Session {
    pub(crate) fn new(connection: Id, app: AppName) -> Self {
        Self {
            agent: Agent {
                id: Id::new(),
                app,
                status: AgentStatus::Working,
                at: OffsetDateTime::now_utc(),
                about: None,
                summary: None,
                answered: None,
                is_here: true,
            },
            connection,
            is_shown: false,
            answered: None,
        }
    }

    /// It does something, so it is at work, unless it waits for an answer.
    pub(crate) fn note_call(&mut self) {
        self.is_shown = true;
        self.agent.at = OffsetDateTime::now_utc();
        self.agent.answered = None;
        if self.agent.status == AgentStatus::Finished {
            self.agent.status = AgentStatus::Working;
            self.agent.summary = None;
        }
    }

    pub(crate) fn report(
        &mut self,
        is_finished: bool,
        summary: Text<500>,
        about: Option<WorkPlace>,
    ) {
        self.agent.status = match is_finished {
            true => AgentStatus::Finished,
            false => AgentStatus::Working,
        };
        self.agent.summary = (!summary.as_str().is_empty()).then_some(summary);
        if about.is_some() {
            self.agent.about = about;
        }
    }

    /// Puts a question in front of the person. One that is open already gives way.
    pub(crate) fn ask(&mut self, text: Text<1000>, choices: Vec<Line<200>>) -> Id {
        let id = Id::new();
        let question = Question { id, text, choices };
        self.agent.status = AgentStatus::Asking { question };
        id
    }

    pub(crate) fn answer_to(&self, id: Id) -> AnswerState {
        match (&self.answered, &self.agent.status) {
            (Some(answer), _) if answer.question_id == id => {
                AnswerState::Answered(answer.text.clone())
            }
            (_, AgentStatus::Asking { question }) if question.id == id => AnswerState::Open,
            _ => AnswerState::Gone,
        }
    }

    /// Takes the answer of the person, when it is to the question that is open.
    pub(crate) fn answer(&mut self, answer: &Answer) -> bool {
        let AgentStatus::Asking { question } = &self.agent.status else {
            return false;
        };
        if question.id != answer.question_id {
            return false;
        }
        self.agent.answered = Some(Answered {
            question: question.text.clone(),
            answer: answer.text.clone(),
        });
        self.answered = Some(answer.clone());
        self.agent.status = AgentStatus::Working;
        self.agent.at = OffsetDateTime::now_utc();
        true
    }

    /// Takes the question back, which the app does not wait for any more.
    pub(crate) fn withdraw(&mut self, id: Id) {
        if self.answer_to(id) == AnswerState::Open {
            self.agent.status = AgentStatus::Working;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn asking() -> (Session, Id) {
        let mut session = Session::new(Id::new(), AppName::parse("Claude Code").unwrap());
        let choices = vec![Line::parse("Yes").unwrap()];
        let id = session.ask(Text::parse("Ship it?").unwrap(), choices);
        (session, id)
    }

    fn answer(question_id: Id) -> Answer {
        let text = Line::parse("Yes").unwrap();
        Answer { question_id, text }
    }

    #[test]
    fn should_take_an_answer_once_and_only_to_the_question_that_is_open() {
        let (mut session, id) = asking();

        assert!(!session.answer(&answer(Id::new())));
        assert!(session.answer(&answer(id)));
        assert!(!session.answer(&answer(id)));
        assert_eq!(
            session.answer_to(id),
            AnswerState::Answered(Line::parse("Yes").unwrap())
        );
        assert_eq!(session.agent.status, AgentStatus::Working);
    }

    #[test]
    fn should_show_the_answer_until_the_app_goes_on() {
        let (mut session, id) = asking();

        session.answer(&answer(id));
        let answered = Answered {
            question: Text::parse("Ship it?").unwrap(),
            answer: Line::parse("Yes").unwrap(),
        };
        assert_eq!(session.agent.answered, Some(answered));

        session.note_call();
        assert_eq!(session.agent.answered, None);
    }

    #[test]
    fn should_keep_a_question_while_the_app_does_something_else() {
        let (mut session, id) = asking();

        session.note_call();
        assert_eq!(session.answer_to(id), AnswerState::Open);
        session.withdraw(id);
        assert_eq!(session.answer_to(id), AnswerState::Gone);
    }

    #[test]
    fn should_be_at_work_again_after_it_finished() {
        let (mut session, _) = asking();
        session.report(true, Text::parse("Done.").unwrap(), None);
        assert_eq!(session.agent.status, AgentStatus::Finished);

        session.note_call();
        assert_eq!(session.agent.status, AgentStatus::Working);
        assert_eq!(session.agent.summary, None);
    }
}
