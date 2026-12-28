import { type FormEvent, useState } from "react";
import { Button as RowButton, Input, TextField } from "react-aria-components";
import { Banner, Button } from "../../../components/controls";
import type { Question } from "../../../ipc/types/question";
import { useAnswer } from "../../../records/agent";
import { errorWords } from "../../../records/words";
import styles from "./agents.module.css";

/** A question of an app, with the answers that it offers and room for another one. */
export function Ask({ question }: { readonly question: Question }) {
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
