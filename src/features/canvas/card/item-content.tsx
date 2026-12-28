import { useSyncExternalStore } from "react";
import { Markdown } from "../../../components/markdown";
import type { ItemOfPlace } from "../../../ipc/types/item-of-place";
import { draftOf, useItem, type Writings } from "../../../records/item";
import { errorWords } from "../../../records/words";
import { PageFrame } from "../../pages";
import styles from "./item-content.module.css";
import { PlanText } from "./plan-text";
import { SmallBoard } from "./small-board";

export interface ItemContentProps {
  readonly place: ItemOfPlace;
  readonly writings: Writings;
  /** Whether a canvas has its words, where it is large enough for some of them to be read. */
  readonly hasWords?: boolean;
}

/** What an item says, as it is now, also when it is being written elsewhere in the window. */
export function ItemContent({
  place,
  writings,
  hasWords = false,
}: ItemContentProps) {
  const { data: item, error } = useItem(place);
  const writing = useSyncExternalStore(writings.subscribe, writings.all).get(
    place.id,
  );
  const draft = writing?.draft ?? (item && draftOf(item.details));
  if (!draft)
    return error && <p className={styles.nothing}>{errorWords(error)}</p>;
  const { content } = draft;
  if (content.kind === "canvas")
    return <SmallBoard canvas={content} place={place} hasWords={hasWords} />;
  if (content.kind === "page")
    return (
      item && (
        <PageFrame
          place={place}
          title={item.details.title}
          revision={item.revision}
          isPicture
        />
      )
    );
  if (content.kind === "plan") return <PlanText plan={content} />;
  return content.text ? (
    <Markdown text={content.text} level={2} />
  ) : (
    <p className={styles.nothing}>Nothing is written in it yet.</p>
  );
}
