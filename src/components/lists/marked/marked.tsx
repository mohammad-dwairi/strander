import styles from "./marked.module.css";

/** A part of a text, from one place to before another. */
export type Mark = readonly [from: number, to: number];

/** Signs that nobody sees, some of which turn the direction of a text, and so could make it look like another one. */
const UNSEEN =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000a-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffc]/g;

export interface MarkedProps {
  readonly text: string;
  /** What was found in it, in its order. */
  readonly marks: readonly Mark[];
}

/** A text with what was found in it marked. A sign that nobody sees is drawn as a dot. */
export function Marked({ text, marks }: MarkedProps) {
  // Each is one unit long, so the marks stay where they are.
  const shown = text.replace(UNSEEN, "•");
  const starts = [0, ...marks.map(([, to]) => to)];
  return starts.map((start, index) => {
    const [from, to] = marks[index] ?? [text.length, text.length];
    return (
      <span key={start}>
        {shown.slice(start, from)}
        {to > from && (
          <mark className={styles.mark}>{shown.slice(from, to)}</mark>
        )}
      </span>
    );
  });
}

/** The marks of a part of a text, as places in that part. */
export const marksWithin = (
  marks: readonly Mark[],
  start: number,
  end: number,
): readonly Mark[] =>
  marks
    .map(([from, to]): Mark => [
      Math.max(from, start) - start,
      Math.min(to, end) - start,
    ])
    .filter(([from, to]) => to > from);
