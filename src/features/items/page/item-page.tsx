import { useLook } from "../../../components/appearance";
import { Banner } from "../../../components/controls";
import type { ItemOfPlace } from "../../../ipc/types/item-of-place";
import { lookOf, useWriting, type Writings } from "../../../records/item";
import { errorWords } from "../../../records/words";
import { useFreshParts } from "../../agents";
import { Cable } from "../cable";
import { ItemForm } from "../form";
import styles from "./item-page.module.css";

export interface ItemPageProps {
  readonly place: ItemOfPlace;
  readonly writings: Writings;
}

/** A plan, a document or a scratch, which is read and written in the same place and looks the same for both. */
export function ItemPage({ place, writings }: ItemPageProps) {
  const fresh = useFreshParts(place.id);
  const { writing, failure, onRetry } = useWriting(place, writings);
  const content = writing?.draft.content;
  const { hasTexture, hasCable, width } = useLook(content && lookOf(content));
  return (
    <div data-texture={hasTexture || undefined} className={styles.ground}>
      <article
        data-kind={content?.kind}
        data-cable={hasCable || undefined}
        data-width={width}
        className={styles.page}
      >
        {hasCable && <Cable />}
        {failure && <Banner onRetry={onRetry}>{errorWords(failure)}</Banner>}
        {writing && (
          <ItemForm
            draft={writing.draft}
            fresh={fresh}
            onChange={(draft) => writings.change(place.id, draft)}
          />
        )}
      </article>
    </div>
  );
}
