import styles from "../card/agents.module.css";
import type { FreshPart } from "./agent-work";

/** Who has just written in a part, beside its heading. */
export const FreshNote = ({
  part,
}: {
  readonly part?: Pick<FreshPart, "who">;
}) => part && <span className={styles.note}>{part.who}</span>;
