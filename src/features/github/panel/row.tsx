import { ListBoxItem } from "react-aria-components";
import type { PullRequest } from "../../../ipc/types/pull-request";
import { rowWords, SaidOf } from "../../../records/pull-request";
import styles from "../github.module.css";

export function Row({ one }: { readonly one: PullRequest }) {
  const said = rowWords(one);
  return (
    <ListBoxItem
      id={one.number}
      textValue={`${one.title} #${one.number}`}
      className={styles.row}
    >
      <span className={styles.name}>{one.title}</span>
      <span className={styles.about}>
        <span className={styles.by}>
          #{one.number} {one.author}
        </span>
        {one.isDraft && <span>Draft</span>}
        {said && <SaidOf said={said} />}
      </span>
    </ListBoxItem>
  );
}
