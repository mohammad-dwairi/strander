import { useLayoutEffect, useRef } from "react";
import { Banner } from "../../components/Banner";
import {
  type CodeEditor,
  createCodeEditor,
} from "../../components/code/codeEditor";
import type { ItemOfPlace } from "../../ipc/types/ItemOfPlace";
import { useWriting } from "../items/useWriting";
import type { Writings } from "../items/writings";
import { errorWords } from "../words";
import styles from "./PageTab.module.css";

/** The most characters that the core takes, of which it says no more than that something is wrong. */
const MOST = 300_000;

export interface PageFileProps {
  readonly place: ItemOfPlace;
  readonly writings: Writings;
}

/** What a page is made of, to write in. It saves itself like any other item. */
export function PageFile({ place, writings }: PageFileProps) {
  const { writing, failure, onRetry } = useWriting(place, writings, {
    endsHere: true,
  });
  const content = writing?.draft.content;
  if (content && content.kind !== "page") return null;
  const isTooLong = content && content.html.trim().length > MOST;
  return (
    <div className={styles.file}>
      {isTooLong ? (
        <Banner>
          {errorWords({ kind: "user", code: "page.too-large", message: "" })}
        </Banner>
      ) : (
        failure && <Banner onRetry={onRetry}>{errorWords(failure)}</Banner>
      )}
      {content && (
        <Html
          text={content.html}
          onChange={(html) => {
            const { draft } = writings.all().get(place.id) ?? writing;
            writings.change(place.id, {
              ...draft,
              content: { kind: "page", html },
            });
          }}
        />
      )}
    </div>
  );
}

interface HtmlProps {
  readonly text: string;
  readonly onChange: (text: string) => void;
}

/** The editor of code with a text that can change elsewhere too, such as by an AI app. */
function Html({ text, onChange }: HtmlProps) {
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
