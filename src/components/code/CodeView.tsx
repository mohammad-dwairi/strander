import { useEffectEvent, useLayoutEffect, useRef } from "react";
import type { BesideLines, CodeEditor } from "./codeEditor";
import styles from "./CodeView.module.css";

/** Shows the editor of a file, which stays as it is when it is not shown. */
export function CodeView({
  editor,
  beside,
}: {
  readonly editor: CodeEditor;
  /** What happens when something beside the lines is pressed here. */
  readonly beside?: BesideLines;
}) {
  const host = useRef<HTMLDivElement>(null);
  const hearing = useEffectEvent(() => beside);
  useLayoutEffect(() => editor.mount(host.current!, () => hearing()), [editor]);
  return <div ref={host} className={styles.view} />;
}
