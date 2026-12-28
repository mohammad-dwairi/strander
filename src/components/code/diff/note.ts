import { type ReactNode, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { DiffSide } from "./diff-lines";
import styles from "./diff-view.module.css";
import type { CodeDiff } from "./types";

export function Note({
  diff,
  side,
  line,
  children,
}: {
  readonly diff: CodeDiff;
  readonly side: DiffSide;
  readonly line: number;
  readonly children: ReactNode;
}) {
  const [element] = useState(() => {
    const element = document.createElement("div");
    element.className = styles.note;
    return element;
  });
  useLayoutEffect(
    () => diff.addNote(side, line, element),
    [diff, side, line, element],
  );
  return createPortal(children, element);
}
