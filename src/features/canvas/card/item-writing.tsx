import { useWriting } from "../../../records/item";
import { errorWords } from "../../../records/words";
import { ContentForm } from "../../items";
import type { ItemContentProps } from "./item-content";
import styles from "./item-content.module.css";

/** A plan or a document to write in, in the place of what it says. It saves itself, as in its own tab. */
export function ItemWriting({ place, writings }: ItemContentProps) {
  const { writing, failure } = useWriting(place, writings, { endsHere: true });
  return (
    <div className={styles.writing}>
      {failure && <p role="alert">{errorWords(failure)}</p>}
      {writing && (
        <ContentForm
          draft={writing.draft}
          isInCard
          onChange={(draft) => writings.change(place.id, draft)}
        />
      )}
    </div>
  );
}
