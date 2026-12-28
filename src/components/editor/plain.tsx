import { useState } from "react";
import { Button, WritingField } from "../controls";
import { Markdown } from "../markdown";
import type { EditorProps } from "./editor";
import styles from "./editor.module.css";

/** A text that would hold the window as an editor: to read, or to write with its signs. */
export function Plain({
  label,
  text,
  onChange,
  level,
  maxLength,
}: EditorProps) {
  const [isWriting, setWriting] = useState(false);
  if (isWriting)
    return (
      <WritingField
        label={label}
        value={text}
        onChange={onChange}
        maxLength={maxLength}
        autoFocus
      />
    );
  return (
    <div className={styles.plain}>
      <Markdown text={text} level={level} />
      <Button onPress={() => setWriting(true)}>Edit as plain text</Button>
    </div>
  );
}
