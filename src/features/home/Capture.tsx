import { type FormEvent, useEffect, useRef, useState } from "react";
import { Button, Form, Input, TextField } from "react-aria-components";
import { v7 as newId } from "uuid";
import { Banner } from "../../components/Banner";
import { DayMenu } from "../../components/DayMenu";
import { MenuItem } from "../../components/Menu";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import { nextScratchName } from "../items/draft";
import { useCreateItem } from "../items/queries";
import { errorWords } from "../words";
import styles from "./Capture.module.css";
import { dueName, nearDays } from "./days";
import { useCreateReminder } from "./queries";

/** What is typed and not kept yet. */
export interface Captured {
  readonly text: string;
  /** The day to be reminded on, or nothing for a scratch. */
  readonly day?: string;
  /** The time of that day, or none. */
  readonly time?: string | null;
}
export const nothingCaptured: Captured = { text: "" };

/** The most that a reminder takes, and that the name of a scratch does, as the core has it. */
const MOST = 300;
const LONGEST_NAME = 120;

export interface CaptureProps {
  readonly workspaceId: string;
  readonly today: string;
  /** The items beside which a scratch goes, or nothing while there is nowhere to keep one. */
  readonly items?: readonly ItemSummary[];
  /** It outlives the page, so that what is typed is still there when the person comes back. */
  readonly captured: Captured;
  readonly onCapture: (captured: Captured) => void;
}

/** One line to write down what comes to mind. Return keeps it as a scratch, or as a reminder once it has a day. */
export function Capture({
  workspaceId,
  today,
  items,
  captured,
  onCapture,
}: CaptureProps) {
  const createItem = useCreateItem();
  const createReminder = useCreateReminder();
  const [said, setSaid] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  /** One for all tries of what is typed, and another once it was kept. */
  const id = useRef<string>(undefined);
  const { text, time = null } = captured;
  // A day that was chosen before midnight can be over.
  const day = captured.day && (captured.day < today ? today : captured.day);
  // A line of text has no signs that control something, such as the tab in what is pasted.
  const line = text.replace(/[\s\p{Cc}]+/gu, " ").trim();
  const isPending = createItem.isPending || createReminder.isPending;
  const canKeep = line !== "" && (day !== undefined || items !== undefined);

  const latest = useRef(captured);
  useEffect(() => {
    latest.current = captured;
  });
  const type = (change: Partial<Captured>) => {
    // Another thing than the one that failed.
    if (change.text !== undefined && !isPending) id.current = undefined;
    setSaid(undefined);
    onCapture({ ...captured, day, ...change });
  };
  const keep = (event?: FormEvent) => {
    event?.preventDefault();
    if (!canKeep || isPending) return;
    // Also after the person left the page, so that what is kept is not there to be kept again.
    const done = (words: string) => () => {
      id.current = undefined;
      setSaid(words);
      // What was typed meanwhile is something else.
      if (latest.current.text === text) onCapture(nothingCaptured);
    };
    id.current ??= newId();
    createItem.reset();
    createReminder.reset();
    if (day) {
      const name = dueName({ day, time }, today);
      const words = /^To/.test(name)
        ? name[0].toLowerCase() + name.slice(1)
        : name;
      createReminder
        .mutateAsync({
          workspaceId,
          id: id.current,
          details: { text: line, day, time },
        })
        // The error is shown from the mutation.
        .then(done(`Reminder set for ${words}`), () => {});
      return;
    }
    // A long line is the text of a scratch, whose name has less room.
    const isName = line.length <= LONGEST_NAME;
    createItem
      .mutateAsync({
        workspaceId,
        projectId: null,
        id: id.current,
        folderId: null,
        details: {
          title: isName ? line : nextScratchName(items ?? []),
          content: { kind: "scratch", text: isName ? "" : line },
        },
      })
      .then(done("Kept in Scratches"), () => {});
  };

  const error = createItem.error ?? createReminder.error;
  return (
    <>
      <Form className={styles.form} onSubmit={keep}>
        <TextField
          aria-label="Write something down"
          className={styles.field}
          value={text}
          maxLength={MOST}
          onChange={(text) => type({ text })}
        >
          <Input
            ref={input}
            className={styles.input}
            autoComplete="off"
            placeholder={said ?? "Write something down"}
          />
        </TextField>
        {line && (
          <>
            <DayMenu
              label={
                day
                  ? `Remind me: ${dueName({ day, time }, today)}, change the day`
                  : "Remind me"
              }
              tone={day ? "set" : undefined}
              days={nearDays(today)}
              first={today}
              chosen={day}
              onChoose={(day) => {
                type({ day });
                // After the menu gave the focus back to its button.
                requestAnimationFrame(() => input.current?.focus());
              }}
              time={time}
              onChooseTime={(time) => {
                type({ day: day ?? today, time });
                requestAnimationFrame(() => input.current?.focus());
              }}
              more={
                day && (
                  <MenuItem
                    name="No reminder"
                    onAction={() => type({ day: undefined, time: null })}
                  />
                )
              }
            >
              {day ? dueName({ day, time }, today) : "Remind me"}
            </DayMenu>
            <Button type="submit" isDisabled={!canKeep} className={styles.keep}>
              {day ? "Reminder" : "Scratch"} <span aria-hidden>↵</span>
            </Button>
          </>
        )}
      </Form>
      <p role="status" className={styles.said}>
        {said}
      </p>
      {error && <Banner onRetry={() => keep()}>{errorWords(error)}</Banner>}
    </>
  );
}
