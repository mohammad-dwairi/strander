//! What an app asks the person.

use serde_json::json;
use strander_agents::{AgentStatus, AgentsState, Answer};
use strander_core::foundation::values::{Id, Line};

use super::support::*;

#[tokio::test]
async fn should_ask_the_person_and_go_on_with_the_answer() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let asks = json!({ "question": "Which rates?", "choices": ["Live", "Cached"] });
    let person = async {
        allow(&mac.agents, "Claude Code").await;
        let is_asking = |state: &AgentsState| {
            state
                .agents
                .iter()
                .any(|agent| matches!(agent.status, AgentStatus::Asking { .. }))
        };
        let state = see(&mac.agents, is_asking).await;
        let AgentStatus::Asking { question } = &state.agents[0].status else {
            unreachable!()
        };
        assert_eq!(question.choices.len(), 2);
        let text = Line::parse("Cached, for an hour").unwrap();
        mac.agents.answer(&Answer {
            question_id: question.id,
            text,
        });
    };

    let (answer, ()) = tokio::join!(done(&app, "ask_person", asks), person);
    assert_eq!(answer["answer"], "Cached, for an hour");

    for (asks, why) in [
        (json!({}), "Give a `question`"),
        (
            json!({ "question": "Which?", "waiting_for": Id::new() }),
            "Give a `question`",
        ),
        (json!({ "waiting_for": "it" }), "not the id"),
        (json!({ "waiting_for": Id::new() }), "not open any more"),
    ] {
        let (is_done, text) = call(&app, "ask_person", asks).await;
        assert!(!is_done && text.contains(why), "{text}");
    }

    done(
        &app,
        "report_status",
        json!({ "status": "finished", "summary": "Rates are cached." }),
    )
    .await;
    app.cancel().await.unwrap();
    // Who finished stays in sight for a person who was away.
    let state = see(&mac.agents, |state| {
        state.agents.iter().any(|agent| !agent.is_here)
    })
    .await;
    assert_eq!(state.agents[0].status, AgentStatus::Finished);
    mac.agents.dismiss(state.agents[0].id);
    assert!(mac.agents.look().await.agents.is_empty());
}
