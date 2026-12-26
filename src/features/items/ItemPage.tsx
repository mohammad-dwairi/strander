import { useEffect, useRef, useSyncExternalStore } from "react";
import { Banner } from "../../components/Banner";
import type { ItemOfPlace } from "../../ipc/types/ItemOfPlace";
import { errorWords } from "../words";
import { ItemForm } from "./ItemForm";
import styles from "./ItemPage.module.css";
import { useItem } from "./queries";
import type { Writings } from "./writings";

export interface ItemPageProps {
  readonly place: ItemOfPlace;
  readonly writings: Writings;
}

/** A plan, a document or a scratch, which is read and written in the same place and looks the same for both. */
export function ItemPage({ place, writings }: ItemPageProps) {
  const { data: item, error, refetch } = useItem(place);
  const writing = useSyncExternalStore(writings.subscribe, writings.all).get(
    place.id,
  );
  const isOpen = useRef(false);
  useEffect(() => {
    // Once it ended, the person has left it, and only its view is still here.
    if (!item || (isOpen.current && !writings.all().has(item.id))) return;
    isOpen.current = true;
    writings.open(place.workspaceId, item);
  }, [item, place.workspaceId, writings]);

  const failure = writing ? writing.error : error;
  return (
    <article className={styles.page}>
      {failure && (
        <Banner
          onRetry={() => void (writing ? writings.retry(place.id) : refetch())}
        >
          {errorWords(failure)}
        </Banner>
      )}
      {writing && (
        <ItemForm
          draft={writing.draft}
          onChange={(draft) => writings.change(place.id, draft)}
        />
      )}
    </article>
  );
}
