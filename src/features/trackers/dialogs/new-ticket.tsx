import { useState } from "react";
import { Label, Radio, RadioGroup } from "react-aria-components";
import { v7 as newId } from "uuid";
import { Dialog, TextField } from "../../../components/controls";
import type { TicketKind } from "../../../ipc/types/ticket-kind";
import type { TicketProperty } from "../../../ipc/types/ticket-property";
import type { TrackerAt } from "../../../ipc/types/tracker-at";
import {
  KindMark,
  ticketWords,
  useTicketTask,
  workKinds,
} from "../../../records/tracker";
import { MOST_TITLE } from "../ticket";
import styles from "./tracker-dialogs.module.css";
import { wordsOf } from "./words-of";

export interface NewTicketProps {
  readonly at: TrackerAt;
  /** What it starts as, before the person says something else. */
  readonly kind: TicketKind;
  /** What else it starts with when it is no epic. */
  readonly properties: readonly TicketProperty[];
  readonly onCreated: (id: string) => void;
  readonly onClose: () => void;
}

const newKinds: readonly TicketKind[] = [...workKinds, "epic"];

/** Asks for a new item, or for an epic that items are put into. */
export function NewTicket({
  at,
  kind: firstKind,
  properties,
  onCreated,
  onClose,
}: NewTicketProps) {
  const [id] = useState(() => newId());
  const [kind, setKind] = useState(firstKind);
  const [title, setTitle] = useState("");
  const task = useTicketTask(at);
  return (
    <Dialog
      title={firstKind === "epic" ? "New epic" : "New item"}
      action="Create"
      isPending={task.isPending}
      problem={wordsOf(task.error)}
      onSubmit={() =>
        task.mutate(
          {
            id,
            do: "create",
            start: { kind, title: title.trim(), partOf: null },
            properties: kind === "epic" ? [] : properties,
          },
          { onSuccess: () => onCreated(id) },
        )
      }
      onClose={onClose}
    >
      <TextField
        label="Title"
        placeholder={
          kind === "epic"
            ? "What do its items work toward?"
            : "What needs doing?"
        }
        value={title}
        onChange={setTitle}
        validate={(title) => (title.trim() ? null : "Give it a title.")}
        maxLength={MOST_TITLE}
        autoFocus
      />
      <RadioGroup
        value={kind}
        onChange={(kind) => setKind(kind as TicketKind)}
        className={styles.group}
      >
        <Label className={styles.label}>Type</Label>
        <div className={styles.types}>
          {newKinds.map((kind) => (
            <Radio key={kind} value={kind} className={styles.type}>
              <KindMark kind={kind} />
              {ticketWords[kind]}
            </Radio>
          ))}
        </div>
      </RadioGroup>
    </Dialog>
  );
}
