import { Banner } from "../../components/Banner";
import { CodePreview } from "../../components/code/CodePreview";
import type { ItemOfPlace } from "../../ipc/types/ItemOfPlace";
import { useItem } from "../items/queries";
import { errorWords } from "../words";
import { PageFrame } from "./PageFrame";
import styles from "./PageTab.module.css";

export interface PageTabProps {
  readonly place: ItemOfPlace;
  /** Whether the person asked for the file that the page is made of. */
  readonly isFileShown: boolean;
}

/** A page of HTML in its tab, as one finished thing. What it is made of is there when the person asks for it. */
export function PageTab({ place, isFileShown }: PageTabProps) {
  const { data: item, error, refetch } = useItem(place);
  const content = item?.details.content;
  return (
    <article className={styles.page}>
      {error && (
        <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>
      )}
      {item &&
        content?.kind === "page" &&
        (isFileShown ? (
          <div className={styles.file}>
            <CodePreview name="page.html" text={content.html} />
          </div>
        ) : (
          <PageFrame
            place={place}
            title={item.details.title}
            revision={item.revision}
          />
        ))}
    </article>
  );
}
