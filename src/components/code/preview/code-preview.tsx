import { useLayoutEffect, useRef } from "react";
import styles from "./code-preview.module.css";
import { showCode, type ShownCodeProps } from "./show-code";

/** The lines around a place in a file, or its first ones. */
export function CodePreview({ name, text, place, lines }: ShownCodeProps) {
  const host = useRef<HTMLDivElement>(null);
  const { line, at: [from, to] = [0, 0] } = place ?? {};
  useLayoutEffect(
    () =>
      showCode(host.current!, {
        name,
        text,
        lines,
        place: line === undefined ? undefined : { line, at: [from, to] },
      }),
    [name, text, lines, line, from, to],
  );
  return <div ref={host} className={styles.view} />;
}
