import type { ReactNode } from "react";
import { Header, MenuSection as AriaMenuSection } from "react-aria-components";
import styles from "./menu.module.css";

/** Items that belong together, under a heading that says what they are. */
export function MenuSection({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <AriaMenuSection>
      <Header className={styles.heading}>{title}</Header>
      {children}
    </AriaMenuSection>
  );
}
