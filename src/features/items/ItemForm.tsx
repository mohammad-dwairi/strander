import { type KeyboardEvent, useRef, useState } from "react";
import { Button, IconButton } from "../../components/Button";
import { Editor } from "../../components/editor/Editor";
import { sentencesOf } from "../../components/sentences";
import { WritingField } from "../../components/WritingField";
import type { Section } from "../../ipc/types/Section";
import { FreshNote, type FreshPart } from "../agents/AgentWork";
import {
  type DecisionDraft,
  type Draft,
  isBlank,
  type PlanDraft,
} from "./draft";
import styles from "./ItemPage.module.css";
import { sectionWords } from "./kindWords";

/** What apps at work have just written, by the names of the parts. */
type Fresh = ReadonlyMap<string, FreshPart>;

export interface ItemFormProps {
  readonly draft: Draft;
  readonly fresh?: Fresh;
  readonly onChange: (draft: Draft) => void;
}

/** What an item says, as it reads and to write in. Nothing has to be saved by the person. */
export function ItemForm({ draft, fresh, onChange }: ItemFormProps) {
  const { title } = draft;
  const form = useRef<HTMLDivElement>(null);

  return (
    <div ref={form} className={styles.form}>
      <div>
        <div
          role="heading"
          aria-level={1}
          aria-label={title.trim() || "No name"}
          className={styles.title}
        >
          <WritingField
            label="Name"
            isLine
            value={title}
            onChange={(title) => onChange({ ...draft, title })}
            maxLength={120}
            placeholder="Name"
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing)
                form.current
                  ?.querySelector<HTMLElement>("[contenteditable=true]")
                  ?.focus();
            }}
          />
        </div>
        {!title.trim() && (
          <p role="status" className={styles.hint}>
            It keeps its last name until you give it another.
          </p>
        )}
      </div>
      <ContentForm draft={draft} fresh={fresh} onChange={onChange} />
    </div>
  );
}

export interface ContentFormProps extends ItemFormProps {
  /** Whether it is in a card of a canvas, where there is less room. */
  readonly isInCard?: boolean;
}

/** What an item says without its name. A canvas and a page of HTML have views of their own. */
export function ContentForm({
  draft,
  fresh,
  onChange,
  isInCard = false,
}: ContentFormProps) {
  const { content } = draft;
  // One that has nothing written in it is there to be written.
  const [wasBlank] = useState(() => isBlank(content));
  if (content.kind === "canvas" || content.kind === "page") return null;
  if (content.kind === "plan")
    return (
      <PlanForm
        plan={content}
        fresh={fresh}
        wasBlank={wasBlank}
        isInCard={isInCard}
        onChange={(content) => onChange({ ...draft, content })}
      />
    );
  const isScratch = content.kind === "scratch";
  const written = fresh?.get(sectionWords.text);
  const editor = (
    <Editor
      label={isScratch ? "Scratch" : sectionWords.text}
      text={content.text}
      onChange={(text) => onChange({ ...draft, content: { ...content, text } })}
      level={2}
      placeholder={`Write${isScratch ? " anything" : ""}, or press / to add something.`}
      maxLength={50_000}
      keepsLines={isScratch}
      hasScreens={!isScratch}
      isPage={!isInCard}
      isInCard={isInCard}
      autoFocus={wasBlank || isScratch || isInCard}
      marked={written?.letters}
    />
  );
  return (
    <>
      {written && (
        <p className={styles.fresh}>
          <FreshNote part={written} />
        </p>
      )}
      {editor}
    </>
  );
}

interface PlanFormProps {
  readonly plan: PlanDraft;
  readonly fresh?: Fresh;
  readonly wasBlank: boolean;
  readonly isInCard: boolean;
  readonly onChange: (plan: PlanDraft) => void;
}

/** Every plan has the same sections in the same order, also the ones without words so far. */
function PlanForm({
  plan,
  fresh,
  wasBlank,
  isInCard,
  onChange,
}: PlanFormProps) {
  const text = (
    name: "goal" | "approach" | "openQuestions",
    placeholder: string,
  ) => (
    <section>
      <SectionHeading name={name} fresh={fresh} />
      <Editor
        label={sectionWords[name]}
        text={plan[name]}
        onChange={(text) => onChange({ ...plan, [name]: text })}
        level={3}
        placeholder={placeholder}
        maxLength={10_000}
        isInCard={isInCard}
        autoFocus={(wasBlank || isInCard) && name === "goal"}
        marked={fresh?.get(sectionWords[name])?.letters}
      />
    </section>
  );
  return (
    <>
      {text("goal", "What is true once this is done?")}
      {text("approach", "How will you get there?")}
      <Decisions
        decisions={plan.decisions}
        fresh={fresh}
        onChange={(decisions) => onChange({ ...plan, decisions })}
      />
      <Steps
        steps={plan.steps}
        fresh={fresh}
        onChange={(steps) => onChange({ ...plan, steps })}
      />
      {text("openQuestions", "What do you not know yet?")}
    </>
  );
}

/** The heading of a section, with who has just written in it beside it. */
function SectionHeading({
  name,
  fresh,
}: {
  readonly name: Section;
  readonly fresh?: Fresh;
}) {
  return (
    <div className={styles.headed}>
      <h2 className={styles.heading}>{sectionWords[name]}</h2>
      <FreshNote part={fresh?.get(sectionWords[name])} />
    </div>
  );
}

/** Whether an app at work has just written one of these texts. */
const isFresh = (part: FreshPart | undefined, ...texts: readonly string[]) =>
  part !== undefined &&
  texts.some((text) =>
    sentencesOf(text).some(({ letters }) => part.letters.has(letters)),
  );

const without = <Row,>(rows: readonly Row[], place: number) =>
  rows.filter((_, other) => other !== place);

function Decisions({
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

interface ReasonProps {
  readonly name: string;
  readonly text: string;
  readonly onChange: (text: string) => void;
  readonly placeholder: string;
  /** Whether it is out of sight while it is blank and nobody writes in its decision. */
  readonly isSeldom?: boolean;
}

function Reason({ name, text, onChange, placeholder, isSeldom }: ReasonProps) {
  return (
    <div
      className={styles.reason}
      data-hidden={(isSeldom && !text) || undefined}
    >
      <span aria-hidden className={styles.reasonName}>
        {name}
      </span>
      <WritingField
        label={name}
        value={text}
        onChange={onChange}
        maxLength={2000}
        placeholder={placeholder}
      />
    </div>
  );
}

/** One line for each step. Return adds one below, and Backspace takes an empty one away. */
function Steps({
  steps,
  fresh,
  onChange,
}: {
  readonly steps: readonly string[];
  readonly fresh?: Fresh;
  readonly onChange: (steps: readonly string[]) => void;
}) {
  // A row is known by a key of its own, so that the focus and its place in the text stay when one goes in above.
  const [keys, setKeys] = useState(() => steps.map((_, place) => place));
  const [focused, setFocused] = useState(-1);
  // One can come or go on the other side of the page too.
  if (keys.length > steps.length) setKeys(keys.slice(0, steps.length));
  else if (keys.length < steps.length)
    setKeys([...keys, Math.max(-1, ...keys) + 1]);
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

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>, place: number) {
    // Return also ends a word that an input method is composing.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      add(place + 1);
    } else if (event.key === "Backspace" && !steps[place]) {
      event.preventDefault();
      const rows = event.currentTarget.closest("ol")!;
      remove(place);
      rows.querySelectorAll("textarea")[Math.max(0, place - 1)]?.focus();
    }
  }

  return (
    <section>
      <SectionHeading name="steps" fresh={fresh} />
      {steps.length > 0 && (
        <ol className={styles.steps}>
          {steps.map((step, place) => (
            <li
              key={keys[place]}
              className={styles.step}
              data-fresh={
                isFresh(fresh?.get(sectionWords.steps), step) || undefined
              }
            >
              <span aria-hidden className={styles.number}>
                {place + 1}
              </span>
              <WritingField
                label={`Step ${place + 1}`}
                isLine
                value={step}
                onChange={(step) => onChange(steps.with(place, step))}
                maxLength={300}
                placeholder="What is done in this step?"
                autoFocus={keys[place] === focused}
                onKeyDown={(event) => onKeyDown(event, place)}
              />
              <span className={styles.remove}>
                <IconButton
                  icon="close"
                  label="Remove step"
                  onPress={() => remove(place)}
                />
              </span>
            </li>
          ))}
        </ol>
      )}
      <Button
        kind="quiet"
        icon="plus"
        isDisabled={isFull}
        onPress={() => add(steps.length)}
      >
        Add a step
      </Button>
    </section>
  );
}
