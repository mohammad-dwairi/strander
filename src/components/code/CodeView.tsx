import { useLayoutEffect, useRef } from "react";
import type { CodeEditor } from "./codeEditor";
import styles from "./CodeView.module.css";

/** Shows the editor of a file, which stays as it is when it is not shown. */
export function CodeView({ editor }: { readonly editor: CodeEditor }) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => editor.mount(host.current!), [editor]);
  return <div ref={host} className={styles.view} />;
}
