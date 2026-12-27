import { DiagramError, linesOf, withoutFence, wordsOf } from "./source";
import { LINE, linesIn, widthOf } from "./textSize";

type Head = "arrow" | "open" | "cross" | "none";

type Step =
  | {
      readonly is: "message";
      readonly from: string;
      readonly to: string;
      readonly text: string;
      readonly isDashed: boolean;
      readonly head: Head;
      readonly isTwoWay: boolean;
    }
  | {
      readonly is: "note";
      readonly from: string;
      readonly to: string;
      readonly place: "over" | "left" | "right";
      readonly text: string;
    }
  | { readonly is: "open"; readonly kind: string; readonly text: string }
  | { readonly is: "else"; readonly text: string }
  | { readonly is: "close" }
  | { readonly is: "activate" | "deactivate"; readonly who: string };

interface Participant {
  readonly name: string;
  readonly isActor: boolean;
}

/** The most messages and other steps that are drawn. */
const MOST_STEPS = 500;
const MOST_PARTICIPANTS = 50;

const arrows: Readonly<
  Record<string, { readonly isDashed: boolean; readonly head: Head }>
> = {
  "->>": { isDashed: false, head: "arrow" },
  "-->>": { isDashed: true, head: "arrow" },
  "->": { isDashed: false, head: "none" },
  "-->": { isDashed: true, head: "none" },
  "-)": { isDashed: false, head: "open" },
  "--)": { isDashed: true, head: "open" },
  "-x": { isDashed: false, head: "cross" },
  "--x": { isDashed: true, head: "cross" },
};
const message =
  /^([^:]+?)\s*(<<)?(--?>>|--?>|--?\)|--?x)\s*([+-])?\s*([^:]+?)\s*(?::\s*(.*))?$/;

function read(text: string) {
  const [header, ...lines] = linesOf(withoutFence(text));
  if (header?.text !== "sequenceDiagram")
    throw new DiagramError(1, "a sequence begins with “sequenceDiagram”.");
  const participants = new Map<string, Participant>();
  const steps: Step[] = [];
  /** What each `end` closes: a frame, or a box around participants, which is not drawn. */
  const open: ("frame" | "box")[] = [];
  let isNumbered = false;
  let count = 0;
  const who = (id: string, line: number) => {
    const name = id.trim();
    if (!participants.has(name)) {
      if (participants.size >= MOST_PARTICIPANTS)
        throw new DiagramError(
          line,
          `there are more than ${MOST_PARTICIPANTS} participants.`,
        );
      participants.set(name, { name, isActor: false });
    }
    return name;
  };
  for (const { number, text } of lines) {
    if (steps.length > MOST_STEPS)
      throw new DiagramError(
        number,
        `there are more than ${MOST_STEPS} steps.`,
      );
    if (/^(title|acc\w+|links?|properties|destroy)\b/.test(text)) continue;
    if (/^autonumber\b/.test(text)) {
      isNumbered = true;
      continue;
    }
    const [, kind, id, name] =
      /^(?:create\s+)?(participant|actor)\s+(.+?)(?:\s+as\s+(.+))?$/.exec(
        text,
      ) ?? [];
    if (kind) {
      who(id, number);
      participants.set(id.trim(), {
        name: wordsOf(name ?? id),
        isActor: kind === "actor",
      });
      continue;
    }
    if (/^box\b/.test(text)) {
      open.push("box");
      continue;
    }
    const [, frame, label] =
      /^(loop|alt|opt|par|critical|break|rect)\b\s*(.*)$/.exec(text) ?? [];
    if (frame) {
      // A coloured ground says nothing, and every diagram here has one look.
      if (frame === "rect") open.push("box");
      else {
        open.push("frame");
        steps.push({ is: "open", kind: frame, text: wordsOf(label) });
      }
      continue;
    }
    const [, other] = /^(?:else|and|option)\b\s*(.*)$/.exec(text) ?? [];
    if (other !== undefined) {
      steps.push({ is: "else", text: wordsOf(other) });
      continue;
    }
    if (text === "end") {
      const closed = open.pop();
      if (!closed) throw new DiagramError(number, "“end” closes nothing.");
      if (closed === "frame") steps.push({ is: "close" });
      continue;
    }
    const [, change, active] =
      /^(activate|deactivate)\s+(.+)$/.exec(text) ?? [];
    if (change) {
      steps.push({
        is: change as "activate" | "deactivate",
        who: who(active, number),
      });
      continue;
    }
    const [, place, about, until, words] =
      /^note\s+(over|left of|right of)\s+([^:,]+)(?:,\s*([^:]+))?:\s*(.*)$/i.exec(
        text,
      ) ?? [];
    if (place) {
      steps.push({
        is: "note",
        place: place.toLowerCase().split(" ")[0] as "over" | "left" | "right",
        from: who(about, number),
        to: who(until ?? about, number),
        text: wordsOf(words),
      });
      continue;
    }
    const [, from, back, arrow, sign, to, says] = message.exec(text) ?? [];
    if (!arrow)
      throw new DiagramError(
        number,
        `“${text.slice(0, 40)}” is no message and no note.`,
      );
    count++;
    const sent = wordsOf(says ?? "");
    const own = { from: who(from, number), to: who(to, number) };
    steps.push({
      is: "message",
      ...own,
      ...arrows[arrow],
      isTwoWay: back !== undefined,
      text: isNumbered ? `${count}. ${sent}` : sent,
    });
    if (sign === "+") steps.push({ is: "activate", who: own.to });
    if (sign === "-") steps.push({ is: "deactivate", who: own.from });
  }
  if (open.length > 0)
    throw new DiagramError(
      lines.at(-1)?.number ?? 1,
      `“end” is missing ${open.length === 1 ? "once" : `${open.length} times`}.`,
    );
  if (participants.size === 0)
    throw new DiagramError(1, "there is nothing in this diagram.");
  return { participants, steps };
}

export interface SequenceDrawing {
  readonly width: number;
  readonly height: number;
  readonly participants: readonly {
    readonly x: number;
    readonly width: number;
    readonly lines: readonly string[];
    readonly isActor: boolean;
    /** The height of its box, which stands at the lower edge of the row. */
    readonly height: number;
  }[];
  /** The height of the row of participants. */
  readonly head: number;
  readonly active: readonly {
    readonly x: number;
    readonly from: number;
    readonly to: number;
  }[];
  readonly frames: readonly {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly kind: string;
    readonly text: string;
    readonly parts: readonly { readonly y: number; readonly text: string }[];
  }[];
  readonly messages: readonly {
    readonly from: number;
    readonly to: number;
    readonly y: number;
    /** Whether somebody sends it to themselves. */
    readonly isLoop: boolean;
    readonly lines: readonly string[];
    readonly isDashed: boolean;
    readonly head: Head;
    readonly isTwoWay: boolean;
  }[];
  readonly notes: readonly {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly lines: readonly string[];
  }[];
}

/** The widest line of a message or a note. */
const MOST_WIDTH = 260;
const PAD = 12;
/** Half the width of the bar on the line of somebody who is busy. */
export const HALF_BAR = 5;
/** How far a message to oneself goes out, and down. */
export const LOOP = { x: 34, y: 22 } as const;
/** The height of the name of a frame. */
export const TAB = 22;

const widest = (lines: readonly string[]) => Math.max(0, ...lines.map(widthOf));

/** Reads a sequence and gives everything in it its place: who takes part from left to right, and what happens downwards. */
export function drawSequence(text: string): SequenceDrawing {
  const { participants, steps } = read(text);
  const order = [...participants.keys()];
  const at = new Map(order.map((id, index) => [id, index]));
  const heads = order.map((id) => {
    const { name, isActor } = participants.get(id)!;
    const lines = linesIn(name, 160);
    return {
      lines,
      isActor,
      width: Math.max(96, widest(lines) + 32),
      height: lines.length * LINE + (isActor ? 46 : 18),
    };
  });

  // The room between two neighbours, and beside the first and the last one.
  const gaps = heads
    .slice(1)
    .map(({ width }, index) => (width + heads[index].width) / 2 + 28);
  let before = heads[0].width / 2;
  let after = heads.at(-1)!.width / 2;
  const need = (from: number, to: number, width: number) => {
    const room = gaps.slice(from, to).reduce((sum, gap) => sum + gap, 0);
    const missing = (width - room) / (to - from);
    if (missing > 0)
      for (let index = from; index < to; index++) gaps[index] += missing;
  };
  const beside = (index: number, side: "left" | "right", width: number) => {
    if (side === "right" && index < gaps.length) need(index, index + 1, width);
    else if (side === "left" && index > 0) need(index - 1, index, width);
    else if (side === "right") after = Math.max(after, width);
    else before = Math.max(before, width);
  };
  const spans = steps.flatMap((step) => {
    if (step.is !== "message" && step.is !== "note") return [];
    const [from, to] = [at.get(step.from)!, at.get(step.to)!];
    const width = widest(linesIn(step.text, MOST_WIDTH));
    return [{ step, from: Math.min(from, to), to: Math.max(from, to), width }];
  });
  // The short ones first, because their room serves the long ones too.
  for (const { step, from, to, width } of spans.toSorted(
    (a, b) => a.to - a.from - (b.to - b.from),
  )) {
    if (step.is === "message") {
      if (from === to) beside(from, "right", LOOP.x + width + 24);
      else need(from, to, width + 36);
    } else if (step.place !== "over")
      beside(from, step.place, width + 2 * PAD + 24);
    else if (from === to) {
      beside(from, "left", width / 2 + PAD + 16);
      beside(from, "right", width / 2 + PAD + 16);
    } else need(from, to, width);
  }
  const depth = steps.reduce(
    (most, step) => {
      const now =
        most.now + Number(step.is === "open") - Number(step.is === "close");
      return { now, most: Math.max(most.most, now) };
    },
    { now: 0, most: 0 },
  ).most;
  const edge = depth * 10 + (depth > 0 ? 16 : 1);
  const xs = [edge + before];
  for (const gap of gaps) xs.push(xs.at(-1)! + gap);
  const right = xs.at(-1)! + after;

  const head = Math.max(...heads.map(({ height }) => height)) + 1;
  let y = head + 14;
  const active: { x: number; from: number; to: number }[] = [];
  const busy = new Map<string, { x: number; from: number }[]>();
  const messages: SequenceDrawing["messages"][number][] = [];
  const notes: SequenceDrawing["notes"][number][] = [];
  const frames: SequenceDrawing["frames"][number][] = [];
  const open: {
    kind: string;
    text: string;
    y: number;
    level: number;
    parts: { y: number; text: string }[];
    from: number;
    to: number;
  }[] = [];
  /** Every frame that is open goes around what is drawn in it. */
  const reach = (from: number, to: number) => {
    for (const frame of open) {
      frame.from = Math.min(frame.from, from);
      frame.to = Math.max(frame.to, to);
    }
  };
  for (const step of steps)
    switch (step.is) {
      case "message": {
        const lines = step.text ? linesIn(step.text, MOST_WIDTH) : [];
        const from = xs[at.get(step.from)!];
        const to = xs[at.get(step.to)!];
        const isLoop = from === to;
        y += lines.length * LINE + 6;
        const { isDashed, head, isTwoWay } = step;
        messages.push({
          from,
          to,
          y,
          isLoop,
          lines,
          isDashed,
          head,
          isTwoWay,
        });
        if (isLoop) reach(from - 20, from + LOOP.x + widest(lines) + 20);
        else reach(Math.min(from, to) - 20, Math.max(from, to) + 20);
        y += isLoop ? LOOP.y + 12 : 14;
        break;
      }
      case "note": {
        const lines = linesIn(step.text, MOST_WIDTH);
        const ends = [xs[at.get(step.from)!], xs[at.get(step.to)!]];
        const [from, to] = [Math.min(...ends), Math.max(...ends)];
        const own = widest(lines) + 2 * PAD;
        const width =
          step.place === "over" && from !== to
            ? Math.max(own, to - from + 40)
            : own;
        const x =
          step.place === "left"
            ? from - 14 - width
            : step.place === "right"
              ? from + 14
              : (from + to - width) / 2;
        const height = lines.length * LINE + 14;
        notes.push({ x, y: y + 4, width, height, lines });
        reach(x - 10, x + width + 10);
        y += height + 16;
        break;
      }
      case "open":
        open.push({
          kind: step.kind,
          text: step.text,
          y: y + 4,
          level: open.length,
          parts: [],
          from: Infinity,
          to: -Infinity,
        });
        y += TAB + 12;
        break;
      case "else":
        open.at(-1)?.parts.push({ y: y + 6, text: step.text });
        y += TAB + 10;
        break;
      case "close": {
        const { kind, text, parts, level, from, to, ...frame } = open.pop()!;
        const isEmpty = from > to;
        const left = (isEmpty ? xs[0] - 20 : from) - 10 * (depth - level - 1);
        const end = (isEmpty ? xs[0] + 60 : to) + 10 * (depth - level - 1);
        const words = [
          widthOf(kind) + widthOf(text) + 50,
          ...parts.map(({ text }) => widthOf(text) + 40),
        ];
        const width = Math.max(end - left, ...words);
        frames.push({
          kind,
          text,
          parts,
          x: left,
          y: frame.y,
          width,
          height: y + 2 - frame.y,
        });
        reach(left, left + width);
        y += 14;
        break;
      }
      case "activate": {
        const own = busy.get(step.who) ?? [];
        own.push({
          x: xs[at.get(step.who)!] + own.length * HALF_BAR,
          from: y - 14,
        });
        busy.set(step.who, own);
        break;
      }
      case "deactivate": {
        const last = busy.get(step.who)?.pop();
        if (last) active.push({ ...last, to: Math.max(y - 14, last.from + 8) });
        break;
      }
    }
  for (const left of busy.values())
    for (const one of left) active.push({ ...one, to: y });

  const ends = [
    right + edge,
    ...frames.map(({ x, width }) => x + width + 2),
    ...notes.map(({ x, width }) => x + width + 2),
    ...messages.map(({ from, isLoop, lines }) =>
      isLoop ? from + LOOP.x + widest(lines) + 12 : 0,
    ),
  ];
  return {
    width: Math.ceil(Math.max(...ends)),
    height: Math.ceil(y + 14),
    head,
    participants: heads.map((head, index) => ({ ...head, x: xs[index] })),
    // The one that began last lies on the others.
    active: active.toSorted((a, b) => a.x - b.x),
    frames: frames.toReversed(),
    messages,
    notes,
  };
}
