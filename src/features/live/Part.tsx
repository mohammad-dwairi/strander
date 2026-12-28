import { createContext, type ReactNode, use } from "react";
import { Button } from "react-aria-components";
import { Icon } from "../../components/Icon";
import type { LiveControls } from "../../components/markdown/live";
import styles from "./Live.module.css";

/** What can be done with a part where the text is written, and nothing where it is only read. */
export const Controls = createContext<LiveControls | undefined>(undefined);

export interface PartProps {
  readonly icon: ReactNode;
  /** The name of the colour that its strand has in the cable. */
  readonly knot: string;
  /** The name of a ticket, before its title. */
  readonly name?: string;
  readonly title: string;
  readonly fact?: ReactNode;
  readonly onOpen: () => void;
  readonly children?: ReactNode;
}

/** One live part: what it is, with its name that opens it, and what it shows. */
export function Part({
  icon,
  knot,
  name,
  title,
  fact,
  onOpen,
  children,
}: PartProps) {
  return (
    <section aria-label={title} data-knot={knot} className={styles.part}>
      <div className={styles.head}>
        {icon}
        <Button className={styles.name} onPress={onOpen}>
          {name && <span className={styles.key}>{name}</span>}
          {title}
        </Button>
        <span className={styles.fact}>{fact}</span>
        {use(Controls)?.beside}
      </div>
      {children}
    </section>
  );
}

/** A link that leads to nothing, with the words that it was written with. */
export function Nothing({
  words,
  children,
}: {
  readonly words: string;
  readonly children: ReactNode;
}) {
  return (
    <section aria-label={words} className={styles.part}>
      <div className={styles.head}>
        <span className={styles.gone}>
          <Icon name="link" />
        </span>
        <span className={styles.lost}>{words}</span>
        <span className={styles.fact}>{children}</span>
        {use(Controls)?.beside}
      </div>
    </section>
  );
}
