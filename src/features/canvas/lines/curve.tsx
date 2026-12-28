import type { LineStyle } from "../../../ipc/types/line-style";
import {
  curveBetween,
  type EndAt,
  headsAt,
  type Point,
} from "../../../records/canvas";
import styles from "../board/board.module.css";

/** A line with what is at its ends, without anything to press. */
export function Curve({
  from,
  to,
  bends,
  style,
}: {
  readonly from: EndAt;
  readonly to: EndAt;
  readonly bends?: readonly Point[];
  readonly style?: LineStyle;
}) {
  return (
    <>
      <path
        className={styles.stroke}
        data-style={style}
        d={curveBetween(from, to, bends).path}
      />
      {[from, to].flatMap((end, side) =>
        headsAt(end).map(({ path, look }, index) => (
          <path
            key={`${side}-${index}`}
            className={styles.head}
            data-look={look}
            d={path}
          />
        )),
      )}
    </>
  );
}
