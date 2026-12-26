import { type KeyboardEvent, useState } from "react";
import { Input, Label, TextArea, TextField } from "react-aria-components";
import styles from "./WritingField.module.css";

export interface WritingFieldProps {
  readonly label: string;
  /** How the label is drawn: as the heading that it is once the text is read, beside the field, or not at all. */
  readonly labelled?: "above" | "beside" | "unseen";
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly maxLength: number;
  readonly placeholder?: string;
  readonly autoFocus?: boolean;
  /** `title` for the title of a page, `line` for one line, and `text` for as many as the person writes. */
  readonly size?: "title" | "line" | "text";
  /** How many lines a `text` has room for before anything is written. */
  readonly rows?: number;
  readonly onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
}

/** What a text cannot hold, and a paste can bring: control characters but line ends and tabs. */
// eslint-disable-next-line no-control-regex
const controls = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g;

/** A part of a page that is being written, in the type that it is read in. One of many lines grows with its text. */
export function WritingField({
  label,
  labelled = "above",
  value,
  onChange,
  maxLength,
  placeholder,
  autoFocus,
  size = "text",
  rows = 2,
  onKeyDown,
}: WritingFieldProps) {
  const [hadFocus] = useState(autoFocus);
  return (
    <TextField
      value={value}
      onChange={(typed) => onChange(typed.replace(controls, ""))}
      maxLength={maxLength}
      autoFocus={hadFocus}
      aria-label={labelled === "unseen" ? label : undefined}
      className={`${styles.field} ${styles[labelled]}`}
    >
      {labelled !== "unseen" && <Label className={styles.label}>{label}</Label>}
      {size === "text" ? (
        // The copy of the text gives the box its height, so that nothing around it moves while it is measured.
        <div className={styles.grow} data-text={`${value}\n`}>
          <TextArea
            rows={rows}
            className={styles.input}
            placeholder={placeholder}
          />
        </div>
      ) : (
        <Input
          className={`${styles.input} ${styles[size]}`}
          placeholder={placeholder}
          onKeyDown={onKeyDown}
        />
      )}
    </TextField>
  );
}
