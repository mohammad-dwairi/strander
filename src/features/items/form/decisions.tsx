import { useState } from "react";
import { Button, IconButton, WritingField } from "../../../components/controls";
import { type DecisionDraft, sectionWords } from "../../../records/item";
import styles from "../page/item-page.module.css";
import { type Fresh, isFresh } from "./fresh";
import { Reason } from "./reason";
import { SectionHeading } from "./section-heading";
import { without } from "./without";

export function Decisions({
  decisions,
  fresh,
  onChange,
}: {
  readonly decisions: readonly DecisionDraft[];
  readonly fresh?: Fresh;
  readonly onChange: (decisions: readonly DecisionDraft[]) => void;
}) {
  // The row that was added last takes the focus, and none does when the page opens.
  const [added, setAdded] = useState(-1);
  return (
    <section>
      <SectionHeading name="decisions" fresh={fresh} />
      {decisions.length > 0 && (
        <ul className={styles.decisions}>
          {decisions.map((decision, place) => {
            const change = (part: Partial<DecisionDraft>) =>
              onChange(decisions.with(place, { ...decision, ...part }));
            return (
              <li
                key={place}
                aria-label={`Decision ${place + 1}`}
                data-fresh={
                  isFresh(
                    fresh?.get(sectionWords.decisions),
                    decision.title,
                    decision.why,
                    decision.insteadOf,
                  ) || undefined
                }
                className={styles.decision}
              >
                <div className={styles.decided}>
                  <WritingField
                    label="What was decided"
                    isLine
                    value={decision.title}
                    onChange={(title) => change({ title })}
                    maxLength={200}
                    placeholder="What was decided?"
                    autoFocus={place === added}
                  />
                  <span className={styles.remove}>
                    <IconButton
                      icon="close"
                      label="Remove decision"
                      onPress={() => {
                        setAdded(-1);
                        onChange(without(decisions, place));
                      }}
                    />
                  </span>
                </div>
                <Reason
                  name="Why"
                  text={decision.why}
                  onChange={(why) => change({ why })}
                  placeholder="No reason yet."
                />
                <Reason
                  name="Instead of"
                  text={decision.insteadOf}
                  onChange={(insteadOf) => change({ insteadOf })}
                  placeholder="What else was there?"
                  isSeldom
                />
              </li>
            );
          })}
        </ul>
      )}
      <Button
        kind="quiet"
        icon="plus"
        isDisabled={decisions.length >= 50}
        onPress={() => {
          setAdded(decisions.length);
          onChange([...decisions, { title: "", why: "", insteadOf: "" }]);
        }}
      >
        Add a decision
      </Button>
    </section>
  );
}
