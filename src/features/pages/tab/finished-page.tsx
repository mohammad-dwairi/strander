import { useId, useState, useSyncExternalStore } from "react";
import { Banner, Button } from "../../../components/controls";
import { useItem } from "../../../records/item";
import { errorWords } from "../../../records/words";
import { PageFrame } from "../frame";
import type { PageTabProps } from "./page-tab";
import styles from "./page-tab.module.css";
import { RunningPage } from "./running-page";

/** The tab whose page runs. There is one at most, and the same page can be on both sides. */
let runner: string | undefined;

const listeners = new Set<() => void>();

const letRun = (id: string) => {
  runner = id;
  for (const listener of listeners) listener();
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Whether there is code in a page, which decides alone whether it can be asked for: what runs is the core's to say. */
const hasCode = (html: string) => /<script\b/i.test(html);

/** Code in the page runs only when the person says so, until they leave the page, also for its file. */
export function FinishedPage({ place }: Pick<PageTabProps, "place">) {
  const { data: item, error, refetch } = useItem(place);
  const content = item?.details.content;
  const html = content?.kind === "page" ? content.html : undefined;
  // What the person saw when they pressed "Run". Whoever changes it, such as an AI app, starts nothing by that.
  const [started, setStarted] = useState<string>();
  const id = useId();
  const isTurn = useSyncExternalStore(subscribe, () => runner === id);
  const isRunning = started !== undefined && started === html && isTurn;
  // Also when it is changed back.
  if (started !== undefined && !isRunning) setStarted(undefined);
  const Shown = isRunning ? RunningPage : PageFrame;
  return (
    <article className={styles.page}>
      {error && (
        <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>
      )}
      {item && content?.kind === "page" && (
        <>
          {hasCode(content.html) && (
            <div className={styles.code}>
              <p>
                {isRunning
                  ? "The code of this page is running."
                  : "This page has code in it."}
              </p>
              <Button
                kind={isRunning ? "secondary" : "primary"}
                onPress={() => {
                  if (!isRunning) letRun(id);
                  setStarted(isRunning ? undefined : html);
                }}
              >
                {isRunning ? "Stop" : "Run"}
              </Button>
            </div>
          )}
          <div className={styles.shown}>
            <Shown
              place={place}
              title={item.details.title}
              revision={item.revision}
            />
          </div>
        </>
      )}
    </article>
  );
}
