import { Banner } from "../../components/Banner";
import type { ItemOfPlace } from "../../ipc/types/ItemOfPlace";
import { errorWords } from "../words";
import { ItemForm } from "./ItemForm";
import styles from "./ItemPage.module.css";
import { useWriting } from "./useWriting";
import type { Writings } from "./writings";

export interface ItemPageProps {
  readonly place: ItemOfPlace;
  readonly writings: Writings;
}

/** A plan, a document or a scratch, which is read and written in the same place and looks the same for both. */
export function ItemPage({ place, writings }: ItemPageProps) {
  const { writing, failure, onRetry } = useWriting(place, writings);
  return (
    <article className={styles.page}>
      {failure && <Banner onRetry={onRetry}>{errorWords(failure)}</Banner>}
      {writing && (
        <ItemForm
          draft={writing.draft}
          onChange={(draft) => writings.change(place.id, draft)}
        />
      )}
    </article>
  );
}
