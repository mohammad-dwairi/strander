import type { Section } from "../../../ipc/types/section";
import { sectionWords } from "../../../records/item";
import { FreshNote } from "../../agents";
import styles from "../page/item-page.module.css";
import type { Fresh } from "./fresh";

/** The heading of a section, with who has just written in it beside it. */
export function SectionHeading({
  name,
  fresh,
}: {
  readonly name: Section;
  readonly fresh?: Fresh;
}) {
  return (
    <div className={styles.headed}>
      <h2 className={styles.heading}>{sectionWords[name]}</h2>
      <FreshNote part={fresh?.get(sectionWords[name])} />
    </div>
  );
}
