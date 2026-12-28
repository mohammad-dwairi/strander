import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAppearance } from "../../components/appearance";
import styles from "./Cable.module.css";
import { strandsOf } from "./strands";

/** One live part in the document: the name of its colour, and how far down it is. */
interface Knot {
  readonly colour: string;
  readonly y: number;
}

const isSame = (one: readonly Knot[], other: readonly Knot[]) =>
  one.length === other.length &&
  one.every(({ colour, y }, at) => {
    const beside = other[at];
    return colour === beside.colour && y === beside.y;
  });

/** Where the live parts stand in what is around the cable. */
const knotsIn = (around: HTMLElement): readonly Knot[] => {
  const { top } = around.getBoundingClientRect();
  return [...around.querySelectorAll<HTMLElement>("[data-knot]")].map(
    (part) => {
      const { top: from, height } =
        part.firstElementChild!.getBoundingClientRect();
      return {
        colour: part.dataset.knot!,
        y: Math.round(from - top + height / 2),
      };
    },
  );
};

/**
 * The cable down the side of a document, once the person chose to have it: a strand for each thing that the document
 * shows, in the colour of its kind, which goes to where that stands. It says nothing that the text does not.
 */
export function Cable() {
  return useAppearance().hasCable ? <Drawn /> : null;
}

function Drawn() {
  const svg = useRef<SVGSVGElement>(null);
  const [knots, setKnots] = useState<readonly Knot[]>([]);
  const [lit, setLit] = useState(-1);

  useLayoutEffect(() => {
    const around = svg.current!.parentElement!;
    let frame = 0;
    const measure = () => {
      const now = knotsIn(around);
      setKnots((before) => (isSame(before, now) ? before : now));
    };
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const onPointer = ({ target }: PointerEvent) => {
      const part =
        target instanceof Element ? target.closest("[data-knot]") : null;
      setLit(
        part ? [...around.querySelectorAll("[data-knot]")].indexOf(part) : -1,
      );
    };
    const onLeave = () => setLit(-1);
    measure();
    // A part moves when it is written above it, and when another one has read what it shows.
    const changes = new MutationObserver((records) => {
      if (records.some(({ target }) => !svg.current?.contains(target))) later();
    });
    changes.observe(around, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    const sizes =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(later);
    sizes?.observe(around);
    around.addEventListener("pointerover", onPointer);
    around.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      changes.disconnect();
      sizes?.disconnect();
      around.removeEventListener("pointerover", onPointer);
      around.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  const strands = useMemo(() => strandsOf(knots.map(({ y }) => y)), [knots]);
  return (
    <svg ref={svg} aria-hidden data-cable className={styles.cable}>
      {strands.map(({ strand, d, isBehind }, at) => (
        <g
          key={at}
          data-behind={isBehind || undefined}
          data-dim={(lit >= 0 && lit !== strand) || undefined}
        >
          {!isBehind && <path d={d} className={styles.edge} />}
          <path d={d} style={{ stroke: `var(--${knots[strand].colour})` }} />
        </g>
      ))}
    </svg>
  );
}
