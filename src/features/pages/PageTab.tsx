import { useId, useState, useSyncExternalStore } from "react";
import { Banner } from "../../components/Banner";
import { Button } from "../../components/Button";
import type { ItemOfPlace } from "../../ipc/types/ItemOfPlace";
import { useItem } from "../items/queries";
import type { Writings } from "../items/writings";
import { errorWords } from "../words";
import { PageFile } from "./PageFile";
import { PageFrame } from "./PageFrame";
import styles from "./PageTab.module.css";
import { RunningPage } from "./RunningPage";

export interface PageTabProps {
  readonly place: ItemOfPlace;
  /** Whether the person asked for the file that the page is made of. */
  readonly isFileShown: boolean;
  readonly writings: Writings;
}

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

/** A page of HTML in its tab, as one finished thing. What it is made of is there, to write in too, when the person asks for it. */
export const PageTab = ({ place, isFileShown, writings }: PageTabProps) =>
  isFileShown ? (
    <PageFile place={place} writings={writings} />
  ) : (
    <FinishedPage place={place} />
  );

/** Code in the page runs only when the person says so, until they leave the page, also for its file. */
function FinishedPage({ place }: Pick<PageTabProps, "place">) {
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
