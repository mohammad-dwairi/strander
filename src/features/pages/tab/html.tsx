import { useLayoutEffect, useRef } from "react";
import { type CodeEditor, createCodeEditor } from "../../../components/code";
import styles from "./page-tab.module.css";

interface HtmlProps {
  readonly text: string;
  readonly onChange: (text: string) => void;
}

/** The editor of code with a text that can change elsewhere too, such as by an AI app. */
export function Html({ text, onChange }: HtmlProps) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<CodeEditor>(undefined);
  /** What is asked for now, without which the editor would begin anew at each change. */
  const latest = useRef({ text, onChange });
  useLayoutEffect(() => {
    const own = createCodeEditor({
      name: "page.html",
      text: latest.current.text,
      canWrite: true,
      onChange: () => {
        latest.current.text = own.text().toString();
        latest.current.onChange(latest.current.text);
      },
    });
    editor.current = own;
    const unmount = own.mount(host.current!);
    return () => {
      unmount();
      own.dispose();
    };
  }, []);
  useLayoutEffect(() => {
    const isFromElsewhere = text !== latest.current.text;
    latest.current = { text, onChange };
    if (isFromElsewhere) editor.current?.replace(text);
  }, [text, onChange]);
  return <div ref={host} className={styles.editor} />;
}
