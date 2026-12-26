import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Button, IconButton } from "../../components/Button";
import { WritingField } from "../../components/WritingField";
import type { DecisionDraft, Draft, PlanDraft } from "./draft";
import styles from "./ItemPage.module.css";
import { sectionWords } from "./kindWords";

export interface ItemFormProps {
  readonly draft: Draft;
  readonly onChange: (draft: Draft) => void;
}

/** What an item says, to write in the places where it is read. Nothing has to be saved by the person. */
export function ItemForm({ draft, onChange }: ItemFormProps) {
  const { title, content } = draft;
  const form = useRef<HTMLDivElement>(null);

  // The text takes the focus in the next frame, after a dialog that closes has given it back to what opened it,
  // unless the person has gone to another field by then.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!form.current?.contains(document.activeElement))
        form.current?.querySelector("textarea")?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  if (content.kind === "scratch")
    return (
      <div ref={form} className={styles.form}>
        <WritingField
          label="Scratch"
          labelled="unseen"
          rows={16}
          value={content.text}
          onChange={(text) =>
            onChange({ ...draft, content: { kind: "scratch", text } })
          }
          maxLength={50_000}
          placeholder="Write anything."
        />
      </div>
    );
  return (
    <div ref={form} className={styles.form}>
      <div>
        <WritingField
          label="Title"
          labelled="unseen"
          size="title"
          value={title}
          onChange={(title) => onChange({ ...draft, title })}
          maxLength={120}
        />
        {!title.trim() && (
          <p role="status" className={styles.hint}>
            It keeps its last title until you give it another.
          </p>
        )}
      </div>
      {content.kind === "plan" ? (
        <PlanForm
          plan={content}
          onChange={(content) => onChange({ ...draft, content })}
        />
      ) : (
        <WritingField
          label={sectionWords.text}
          labelled="unseen"
          rows={12}
          value={content.text}
          onChange={(text) =>
            onChange({ ...draft, content: { kind: "note", text } })
          }
          maxLength={50_000}
          placeholder="Write in Markdown: ## for a heading, - for a list."
        />
      )}
    </div>
  );
}

interface PlanFormProps {
  readonly plan: PlanDraft;
  readonly onChange: (plan: PlanDraft) => void;
}

function PlanForm({ plan, onChange }: PlanFormProps) {
  const text = (
    name: "goal" | "approach" | "openQuestions",
    placeholder: string,
  ) => (
    <WritingField
      label={sectionWords[name]}
      value={plan[name]}
      onChange={(text) => onChange({ ...plan, [name]: text })}
      maxLength={10_000}
      placeholder={placeholder}
    />
  );
  return (
    <>
      {text("goal", "What is true once this is done?")}
      {text("approach", "How will you get there?")}
      <Decisions
        decisions={plan.decisions}
        onChange={(decisions) => onChange({ ...plan, decisions })}
      />
      <Steps
        steps={plan.steps}
        onChange={(steps) => onChange({ ...plan, steps })}
      />
      {text("openQuestions", "What do you not know yet?")}
    </>
  );
}

const without = <Row,>(rows: readonly Row[], place: number) =>
  rows.filter((_, other) => other !== place);

function Decisions({
  decisions,
  onChange,
}: {
  readonly decisions: readonly DecisionDraft[];
  readonly onChange: (decisions: readonly DecisionDraft[]) => void;
}) {
  // The row that was added last takes the focus, and none does when the form opens.
  const [added, setAdded] = useState(-1);
  return (
    <section>
      <h2 className={styles.heading}>{sectionWords.decisions}</h2>
      <div className={styles.decisions}>
        {decisions.map((decision, place) => {
          const change = (part: Partial<DecisionDraft>) =>
            onChange(decisions.with(place, { ...decision, ...part }));
          return (
            <div
              key={place}
              role="group"
              aria-label={`Decision ${place + 1}`}
              className={styles.decision}
            >
              <div className={styles.row}>
                <WritingField
                  label="What was decided"
                  labelled="unseen"
                  size="line"
                  value={decision.title}
                  onChange={(title) => change({ title })}
                  maxLength={200}
                  placeholder="What was decided?"
                  autoFocus={place === added}
                />
                <IconButton
                  icon="close"
                  label="Remove decision"
                  onPress={() => {
                    setAdded(-1);
                    onChange(without(decisions, place));
                  }}
                />
              </div>
              <WritingField
                label="Why"
                labelled="beside"
                rows={1}
                value={decision.why}
                onChange={(why) => change({ why })}
                maxLength={2000}
              />
              <WritingField
                label="Instead of"
                labelled="beside"
                rows={1}
                value={decision.insteadOf}
                onChange={(insteadOf) => change({ insteadOf })}
                maxLength={2000}
              />
            </div>
          );
        })}
        <div>
          <Button
            icon="plus"
            isDisabled={decisions.length >= 50}
            onPress={() => {
              setAdded(decisions.length);
              onChange([...decisions, { title: "", why: "", insteadOf: "" }]);
            }}
          >
            Add a decision
          </Button>
        </div>
      </div>
    </section>
  );
}

/** One line for each step. Return adds one below, and Backspace takes an empty one away. */
function Steps({
  steps,
  onChange,
}: {
  readonly steps: readonly string[];
  readonly onChange: (steps: readonly string[]) => void;
}) {
  // A row is known by a key of its own, so that the focus and its place in the text stay when one goes in above.
  const [keys, setKeys] = useState(() => steps.map((_, place) => place));
  const [focused, setFocused] = useState(-1);
  const isFull = steps.length >= 100;

  function add(place: number) {
    if (isFull) return;
    const key = Math.max(-1, ...keys) + 1;
    setKeys(keys.toSpliced(place, 0, key));
    setFocused(key);
    onChange(steps.toSpliced(place, 0, ""));
  }

  function remove(place: number) {
    setKeys(without(keys, place));
    onChange(without(steps, place));
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>, place: number) {
    // Return also ends a word that an input method is composing.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      add(place + 1);
    } else if (event.key === "Backspace" && !steps[place]) {
      event.preventDefault();
      const rows = event.currentTarget.closest("ol")!;
      remove(place);
      rows.querySelectorAll("input")[Math.max(0, place - 1)]?.focus();
    }
  }

  return (
    <section>
      <h2 className={styles.heading}>{sectionWords.steps}</h2>
      <ol className={styles.writtenSteps}>
        {steps.map((step, place) => (
          <li key={keys[place]} className={styles.row}>
            <span aria-hidden className={styles.number}>
              {place + 1}
            </span>
            <WritingField
              label={`Step ${place + 1}`}
              labelled="unseen"
              size="line"
              value={step}
              onChange={(step) => onChange(steps.with(place, step))}
              maxLength={300}
              autoFocus={keys[place] === focused}
              onKeyDown={(event) => onKeyDown(event, place)}
            />
            <IconButton
              icon="close"
              label="Remove step"
              onPress={() => remove(place)}
            />
          </li>
        ))}
      </ol>
      <Button icon="plus" isDisabled={isFull} onPress={() => add(steps.length)}>
        Add a step
      </Button>
    </section>
  );
}
