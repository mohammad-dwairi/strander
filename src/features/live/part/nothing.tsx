import type { ReactNode } from "react";
import { Icon } from "../../../components/controls";
import styles from "../live.module.css";
import { Box } from "./box";

/** A link that leads to nothing, with the words that it was written with. */
export function Nothing({
  words,
  children,
}: {
  readonly words: string;
  readonly children: ReactNode;
}) {
  return (
    <Box label={words}>
      {(options) => (
        <div className={styles.head}>
          <span className={styles.gone}>
            <Icon name="link-off" />
          </span>
          <span className={styles.lost}>{words}</span>
          <span className={styles.fact}>{children}</span>
          {options}
        </div>
      )}
    </Box>
  );
}
