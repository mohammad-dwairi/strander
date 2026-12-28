import type { ReactNode } from "react";
import styles from "./picture.module.css";

export interface PictureProps {
  readonly label: string;
  /** The part of its own coordinates that is seen. */
  readonly box: {
    readonly x?: number;
    readonly y?: number;
    readonly width: number;
    readonly height: number;
  };
  readonly children: ReactNode;
}

/** The size of the letters of a text, in which a diagram has its own size. */
const TEXT = 15;

/**
 * The frame of a diagram in a text. A large one gets smaller to fit, but never so small that it cannot be read: then it is
 * moved to the side, as a table is.
 */
export function Picture({ label, box, children }: PictureProps) {
  const { x = 0, y = 0, width, height } = box;
  return (
    <div data-diagram="" className={styles.frame}>
      <svg
        role="img"
        aria-label={label}
        className={styles.picture}
        style={{
          width: `${width / TEXT}em`,
          minWidth: `${(width * 0.68) / TEXT}em`,
        }}
        viewBox={`${x} ${y} ${width} ${height}`}
      >
        {children}
      </svg>
    </div>
  );
}
