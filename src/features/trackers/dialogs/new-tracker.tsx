import { useState } from "react";
import { RadioGroup } from "react-aria-components";
import { v7 as newId } from "uuid";
import { Dialog, TextField } from "../../../components/controls";
import type { Tracker } from "../../../ipc/types/tracker";
import {
  cleanKey,
  isKey,
  keyFor,
  MOST_KEY,
  useCreateTracker,
} from "../../../records/tracker";
import { KindCard } from "./kind-card";
import { MOST_NAME } from "./limits";
import { ScrumSketch } from "./scrum-sketch";
import { SimpleSketch } from "./simple-sketch";
import styles from "./tracker-dialogs.module.css";
import { wordsOf } from "./words-of";

export interface NewTrackerProps {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly onCreated: (tracker: Tracker) => void;
  readonly onClose: () => void;
}

/** Asks for a new tracker: which of the two kinds it is, its name, and what the names of its items begin with. */
export function NewTracker({
  workspaceId,
  projectId,
  onCreated,
  onClose,
}: NewTrackerProps) {
  const [id] = useState(() => newId());
  const [kind, setKind] = useState("scrum");
  const [name, setName] = useState("");
  /** Nothing until the person types one, so that it follows the name. */
  const [ownKey, setOwnKey] = useState<string>();
  const create = useCreateTracker();
  const key = ownKey ?? keyFor(name);
  return (
    <Dialog
      title="New tracker"
      action="Create tracker"
      isPending={create.isPending}
      problem={wordsOf(create.error)}
      onSubmit={() =>
        create.mutate(
          {
            tracker: { workspaceId, projectId, id },
            key,
            details: { name: name.trim(), usesSprints: kind === "scrum" },
          },
          { onSuccess: onCreated },
        )
      }
      onClose={onClose}
    >
      <RadioGroup
        aria-label="Kind of tracker"
        value={kind}
        onChange={setKind}
        className={styles.kinds}
      >
        <KindCard
          value="simple"
          name="Simple"
          about="A board where work flows from one column to the next."
        >
          <SimpleSketch />
        </KindCard>
        <KindCard
          value="scrum"
          name="Scrum"
          about="The same board, with a backlog and sprints."
        >
          <ScrumSketch />
        </KindCard>
      </RadioGroup>
      <div className={styles.naming}>
        <TextField
          label="Name"
          value={name}
          onChange={setName}
          validate={(name) => (name.trim() ? null : "Give the tracker a name.")}
          maxLength={MOST_NAME}
          autoFocus
        />
        <TextField
          label="Key"
          value={key}
          onChange={(typed) => setOwnKey(cleanKey(typed))}
          validate={(key) => (isKey(key) ? null : "Two to six letters.")}
          maxLength={MOST_KEY}
        />
      </div>
      <p className={styles.help}>
        Its items are called {key || "KEY"}-1, {key || "KEY"}-2 and so on. You
        can turn sprints on or off later.
      </p>
    </Dialog>
  );
}
