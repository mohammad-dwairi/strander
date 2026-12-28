import { useState } from "react";
import { v7 as newId } from "uuid";
import { IconButton } from "../../../../components/controls";
import type { Criterion } from "../../../../ipc/types/criterion";
import { NewLine } from "../../new-line";
import { Check } from "./check";
import { Heading } from "./heading";
import { MOST_CRITERION } from "./limits";
import { LineText } from "./line-text";
import styles from "./ticket-body.module.css";
import type { Run } from "./ticket-run";

/** What has to be true before a ticket is done, each with a box to tick. */
export function Criteria({
  criteria,
  onTask,
}: {
  readonly criteria: readonly Criterion[];
  readonly onTask: Run;
}) {
  const [isAdding, setAdding] = useState(false);
  const met = criteria.filter(({ isDone }) => isDone).length;
  return (
    <section aria-label="Acceptance criteria">
      <Heading
        note={criteria.length > 0 ? `${met} of ${criteria.length}` : undefined}
      >
        Acceptance criteria
      </Heading>
      <ul className={styles.lines}>
        {criteria.map(({ id, text, isDone }) => (
          <li key={id} className={styles.line} data-done={isDone || undefined}>
            <Check
              label={text}
              isSelected={isDone}
              onChange={(isDone) =>
                void onTask({
                  do: "change-criterion",
                  criterionId: id,
                  text,
                  isDone,
                })
              }
            />
            <LineText
              label="Criterion"
              text={text}
              maxLength={MOST_CRITERION}
              onKeep={(text) =>
                onTask({
                  do: "change-criterion",
                  criterionId: id,
                  text,
                  isDone,
                })
              }
            />
            <span className={styles.remove}>
              <IconButton
                icon="close"
                label="Remove criterion"
                onPress={() =>
                  void onTask({ do: "delete-criterion", criterionId: id })
                }
              />
            </span>
          </li>
        ))}
      </ul>
      <NewLine
        label="Add a criterion"
        placeholder="What has to be true?"
        maxLength={MOST_CRITERION}
        isOpen={isAdding}
        onOpenChange={setAdding}
        onAdd={(text) =>
          onTask({ do: "add-criterion", criterionId: newId(), text })
        }
      />
    </section>
  );
}
