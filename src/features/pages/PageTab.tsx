import { Banner } from "../../components/Banner";
import type { ItemOfPlace } from "../../ipc/types/ItemOfPlace";
import { useItem } from "../items/queries";
import { errorWords } from "../words";
import type { Writings } from "../items/writings";
import { PageFile } from "./PageFile";
import { PageFrame } from "./PageFrame";
import styles from "./PageTab.module.css";

export interface PageTabProps {
  readonly place: ItemOfPlace;
  /** Whether the person asked for the file that the page is made of. */
  readonly isFileShown: boolean;
  readonly writings: Writings;
}

/** A page of HTML in its tab, as one finished thing. What it is made of is there, to write in too, when the person asks for it. */
export function PageTab({ place, isFileShown, writings }: PageTabProps) {
  const { data: item, error, refetch } = useItem(place);
  if (isFileShown) return <PageFile place={place} writings={writings} />;
  return (
    <article className={styles.page}>
      {error && (
        <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>
      )}
      {item && item.details.content.kind === "page" && (
        <PageFrame
          place={place}
          title={item.details.title}
          revision={item.revision}
        />
      )}
    </article>
  );
}
