import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { IconButton } from "../Button";
import { type CodeDiff, createCodeDiff } from "./codeDiff";
import styles from "./DiffView.module.css";

export interface DiffViewProps {
  /** The name of the file, which tells the language. */
  readonly name: string;
  readonly before: string;
  readonly now: string;
  /** What stands over each side. */
  readonly sides?: { readonly before: string; readonly now: string };
}

const SINCE_COMMIT = { before: "HEAD", now: "Working tree" };

/** What a file was and what it is, beside each other. */
export function DiffView({
  name,
  before,
  now,
  sides = SINCE_COMMIT,
}: DiffViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const [first] = useState({
    before,
    now,
    labels: {
      before: `${name}, ${sides.before}`,
      now: `${name}, ${sides.now}`,
    },
  });
  const shown = useRef<CodeDiff>(undefined);
  useLayoutEffect(() => {
    const diff = createCodeDiff({
      name,
      ...first,
    });
    const unmount = diff.mount(host.current!);
    shown.current = diff;
    return () => {
      unmount();
      diff.dispose();
    };
  }, [name, first]);
  useEffect(() => shown.current?.show(before, now), [before, now]);
  return (
    <div className={styles.diff}>
      <div className={styles.sides}>
        <span>{sides.before}</span>
        <span>{sides.now}</span>
        <IconButton
          icon="up"
          label="Previous change"
          shortcut="⇧F7"
          onPress={() => shown.current?.toPrevious()}
        />
        <IconButton
          icon="down"
          label="Next change"
          shortcut="F7"
          onPress={() => shown.current?.toNext()}
        />
      </div>
      <div ref={host} className={styles.view} />
    </div>
  );
}
