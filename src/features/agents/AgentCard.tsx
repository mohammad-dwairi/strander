import { type FormEvent, useState } from "react";
import { Button as RowButton, Input, TextField } from "react-aria-components";
import { Banner } from "../../components/Banner";
import { Button, IconButton } from "../../components/Button";
import type { Agent } from "../../ipc/types/Agent";
import type { Question } from "../../ipc/types/Question";
import type { WorkPlace } from "../../ipc/types/WorkPlace";
import { titleOf } from "../activity/activityWords";
import { PlaceIcon } from "../activity/PlaceIcon";
import { errorWords, initialsOf } from "../words";
import styles from "./Agents.module.css";
import { useAnswer, useDismiss } from "./queries";
import { stateOf, stateWords } from "./states";

export interface AgentCardProps {
  readonly agent: Agent;
  readonly workspaceId: string;
  readonly now: Date;
  readonly onOpen: (place: WorkPlace) => void;
}

/** An app that uses Strander: what it does, what it worked on last and what it wants to know. */
export function AgentCard({ agent, workspaceId, now, onOpen }: AgentCardProps) {
  const { app, about, status, summary } = agent;
  const state = stateOf(agent, now);
  const dismiss = useDismiss();
  return (
    <section aria-label={app} data-state={state} className={styles.card}>
      <header className={styles.head}>
        <span aria-hidden className={styles.mark}>
          {initialsOf(app)}
        </span>
        <span className={styles.names}>
          <span className={styles.app}>{app}</span>
          <span role="status" className={styles.state}>
            {stateWords(agent, now, true)}
          </span>
        </span>
        {(state === "finished" || state === "quiet") && (
          <IconButton
            icon="close"
            label={`Hide ${app}`}
            onPress={() => dismiss.mutate(agent.id)}
          />
        )}
      </header>
      {summary && <p className={styles.summary}>{summary}</p>}
      {about && state !== "finished" && (
        <RowButton
          className={styles.about}
          // What is in another workspace is opened from there.
          isDisabled={about.workspaceId !== workspaceId}
          onPress={() => onOpen(about)}
        >
          <PlaceIcon place={about.place} />
          <span className={styles.place}>{titleOf(about.place)}</span>
        </RowButton>
      )}
      {status.is === "asking" && (
        <Ask key={status.question.id} question={status.question} />
      )}
    </section>
  );
}

/** A question of an app, with the answers that it offers and room for another one. */
function Ask({ question }: { readonly question: Question }) {
  const [typed, setTyped] = useState("");
  const answer = useAnswer();
  const send = (text: string) =>
    answer.mutate({ questionId: question.id, text });
  const isSent = answer.isPending || answer.isSuccess;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (typed.trim() && !isSent) send(typed.trim());
  };
  return (
    <>
      <p className={styles.question}>{question.text}</p>
      {question.choices.map((choice, at) => (
        <RowButton
          key={at}
          className={styles.choice}
          isDisabled={isSent}
          onPress={() => send(choice)}
        >
          {choice}
        </RowButton>
      ))}
      <form className={styles.other} onSubmit={submit}>
        <TextField
          aria-label={question.choices.length ? "Another answer" : "Answer"}
          value={typed}
          onChange={setTyped}
          maxLength={2000}
          className={styles.field}
        >
          <Input
            className={styles.input}
            placeholder={question.choices.length ? "Another answer" : "Answer"}
          />
        </TextField>
        <Button
          kind="primary"
          type="submit"
          isDisabled={!typed.trim() || isSent}
        >
          Send
        </Button>
      </form>
      {answer.error && <Banner>{errorWords(answer.error)}</Banner>}
    </>
  );
}
