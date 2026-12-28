import { type KeyboardEvent, useState } from "react";
import { Button, IconButton, WritingField } from "../../../components/controls";
import { sectionWords } from "../../../records/item";
import styles from "../page/item-page.module.css";
import { type Fresh, isFresh } from "./fresh";
import { SectionHeading } from "./section-heading";
import { without } from "./without";

/** One line for each step. Return adds one below, and Backspace takes an empty one away. */
export function Steps({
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
