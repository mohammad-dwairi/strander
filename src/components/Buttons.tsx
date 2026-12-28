import type { ReactNode } from "react";
import styles from "./Buttons.module.css";

export interface ButtonsProps {
  /** One button or two, and seldom three. The main one is the last, and what leads back or does more is before it. */
  readonly children: ReactNode;
  /** For a page that is one narrow column: they fill it at any width. */
  readonly fills?: boolean;
}

/**
 * Where the buttons of a form, a dialog or an empty panel stand, so that they are found at the same place everywhere: at
 * both ends, the main one at the right, with what does nearly the same beside it. In a narrow place they fill the width.
 */
export function Buttons({ children, fills }: ButtonsProps) {
  return (
    <div className={styles.place}>
      <div className={styles.buttons} data-fills={fills}>
        {children}
      </div>
    </div>
  );
}
