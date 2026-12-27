import { useLayoutEffect, useRef } from "react";
import styles from "./CodePreview.module.css";
import { type ShownCodeProps, showCode } from "./showCode";

/** The lines around a place in a file. */
export function CodePreview({ name, text, place }: ShownCodeProps) {
  const host = useRef<HTMLDivElement>(null);
  const { line } = place;
  const [from, to] = place.at;
  useLayoutEffect(
    () =>
      showCode(host.current!, { name, text, place: { line, at: [from, to] } }),
    [name, text, line, from, to],
  );
  return <div ref={host} className={styles.view} />;
}
