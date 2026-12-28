/** One thing that a document shows, as a strand of its cable: which way it goes, and what of it is behind the others. */
export interface Stretch {
  /** Which one it is, from the top of the document. */
  readonly strand: number;
  readonly d: string;
  readonly isBehind: boolean;
}

/** Where the middle of the cable is, and where a strand arrives. */
const MIDDLE = 28;

const ARRIVAL = 66;

/** How far down a strand goes around once. */
const TURN = 230;

/** How far before its end a strand leaves the cable. */
const BEND = 46;

/** More strands than these at once are not told apart, so the next one takes the place of the one that leaves. */
export const MOST = 7;

/** How far it takes the others to close up after one has left, and a strand to come to the side of the text. */
const CLOSING = 190;

const TURNING = 300;

const STEP = 6;

const ease = (x: number) => {
  const at = Math.max(0, Math.min(1, x));
  return at * at * (3 - 2 * at);
};

const width = (strands: number) => (strands > 1 ? 2 + 2.3 * (strands - 1) : 0);

/**
 * A cable down the side of a document, of a strand for each thing in it. `ends` says how far down each thing is, from
 * the top. A strand leaves the cable where its thing stands, and is at the side of the text by then.
 *
 * What is behind comes first, then what is in front, so that they can be drawn in this order.
 */
export function strandsOf(ends: readonly number[]): readonly Stretch[] {
  const leaves = ends.map((end) => Math.max(0, end - BEND));
  const ofLast = Math.min(ends.length, MOST);
  const firstOfLast = ends.length - ofLast;
  // How much sooner or later each one goes around, to leave at the side of the text.
  const shifts: number[] = [];

  /** Where a strand is at a height, and whether it is in front there. */
  const at = (strand: number, y: number) => {
    let turn = strand / ofLast;
    let wide = width(ofLast);
    // The last ones close up each time that one of them has left. Before that another one took its place.
    if (strand >= firstOfLast) {
      const rank = strand - firstOfLast;
      let offset = rank / ofLast;
      for (let gone = 0; gone < rank; gone++) {
        const left = ofLast - gone - 1;
        const part = ease((y - leaves[firstOfLast + gone]) / CLOSING);
        offset += ((rank - gone - 1) / left - offset) * part;
        wide += (width(left) - wide) * part;
      }
      turn = firstOfLast / ofLast + offset;
    }
    turn += y / TURN;
    turn +=
      (shifts[strand] ?? 0) * ease((y - leaves[strand] + TURNING) / TURNING);
    const before = strand - MOST;
    if (before >= 0)
      turn += shifts[before] * (1 - ease((y - leaves[before]) / TURNING));
    const angle = turn * 2 * Math.PI;
    return {
      x: MIDDLE + wide * Math.sin(angle),
      isFront: Math.cos(angle) >= 0,
      turn,
    };
  };

  ends.forEach((_, strand) => {
    const more = 0.245 - at(strand, leaves[strand]).turn;
    shifts[strand] = more - Math.round(more);
  });

  const behind: Stretch[] = [];
  const front: Stretch[] = [];
  const leaving: Stretch[] = [];
  ends.forEach((end, strand) => {
    const last = leaves[strand];
    let points: string[] = [];
    let isFront: boolean | undefined;
    const close = (to: Stretch[], rest = "") =>
      void to.push({
        strand,
        d: `M${points.join("L")}${rest}`,
        isBehind: to === behind,
      });
    let y = strand < MOST ? 0 : leaves[strand - MOST];
    for (;;) {
      const here = at(strand, y);
      const point = `${here.x.toFixed(1)} ${y.toFixed(1)}`;
      points.push(point);
      if (isFront !== undefined && here.isFront !== isFront) {
        close(isFront ? front : behind);
        points = [point];
      }
      isFront = here.isFront;
      if (y >= last) {
        const x = here.x;
        close(
          leaving,
          `C${x.toFixed(1)} ${end - 12} ${(x + 8).toFixed(1)} ${end} ${ARRIVAL} ${end}`,
        );
        break;
      }
      y = Math.min(y + STEP, last);
    }
  });
  // The first one that leaves is above those that go on.
  return [...behind, ...front, ...leaving.reverse()];
}
