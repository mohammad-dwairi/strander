import { type Chunk, getChunks, type MergeView } from "@codemirror/merge";
import {
  type EditorState,
  type Extension,
  type Range,
  StateEffect,
  StateField,
} from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  gutter,
  GutterMarker,
  keymap,
  WidgetType,
} from "@codemirror/view";

/** Which of the two states a line is in. */
export type DiffSide = "before" | "after";

/** Some lines of one side, counted from 1. */
export interface DiffLines {
  readonly side: DiffSide;
  readonly from: number;
  readonly to: number;
}

/** Who writes beside lines: where they can, and what happens once they ask for it. */
export interface LineWriting {
  readonly takes: (side: DiffSide, line: number) => boolean;
  /** Nothing when the lines that are selected cannot be written to. */
  readonly onLines: (lines?: DiffLines) => void;
}

/** What stands under a line. It is drawn elsewhere, and keeps its element while the lines around it come and go. */
class Note extends WidgetType {
  constructor(readonly element: HTMLElement) {
    super();
  }
  override eq(other: Note) {
    return other.element === this.element;
  }
  override toDOM() {
    return this.element;
  }
  override get estimatedHeight() {
    return this.element.offsetHeight || -1;
  }
  // What is typed or pressed in it is its own.
  override ignoreEvent() {
    return true;
  }
}

/** The room beside a note, so that the same lines stay at the same height. */
class Room extends WidgetType {
  constructor(readonly height: number) {
    super();
  }
  override eq(other: Room) {
    return other.height === this.height;
  }
  override toDOM() {
    const room = document.createElement("div");
    room.className = "cm-noteRoom";
    room.style.height = `${this.height}px`;
    return room;
  }
  override get estimatedHeight() {
    return this.height;
  }
}

const putNotes = StateEffect.define<DecorationSet>();
const notes = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, transaction) {
    for (const effect of transaction.effects)
      if (effect.is(putNotes)) return effect.value;
    return value.map(transaction.changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});

/** The line under the pointer. */
const point = StateEffect.define<number>();
const pointed = StateField.define<number>({
  create: () => 0,
  update: (value, transaction) =>
    transaction.effects.reduce(
      (line, effect) => (effect.is(point) ? effect.value : line),
      value,
    ),
});

const plus = new (class extends GutterMarker {
  override toDOM() {
    const mark = document.createElement("span");
    mark.className = "cm-note";
    mark.textContent = "+";
    return mark;
  }
})();

function selectedLines({ doc, selection: { main } }: EditorState) {
  const from = doc.lineAt(main.from).number;
  const last = doc.lineAt(main.to);
  // A selection that ends at the start of a line has nothing of it.
  const to =
    main.to === last.from && last.number > from ? last.number - 1 : last.number;
  return { from, to };
}

const look = EditorView.theme({
  ".cm-notes": { width: "18px" },
  ".cm-notes .cm-gutterElement": { cursor: "default" },
  ".cm-note": {
    display: "block",
    width: "16px",
    height: "16px",
    margin: "2px 0 0 1px",
    borderRadius: "4px",
    color: "var(--on-colour)",
    background: "var(--action)",
    fontSize: "14px",
    lineHeight: "16px",
    textAlign: "center",
  },
  ".cm-noteRoom": { background: "var(--diff-blank)" },
});

/** Lets a person write beside the lines of one side. */
export function lineWriting(
  side: DiffSide,
  writing: () => LineWriting | undefined,
): Extension {
  const pointAt = (view: EditorView, position: number | null) => {
    const line = position === null ? 0 : view.state.doc.lineAt(position).number;
    if (line !== view.state.field(pointed))
      view.dispatch({ effects: point.of(line) });
  };
  const takes = (line: number) => writing()?.takes(side, line) ?? false;
  return [
    notes,
    pointed,
    look,
    gutter({
      class: "cm-notes",
      lineMarker(view, block) {
        const { number } = view.state.doc.lineAt(block.from);
        return number === view.state.field(pointed) && takes(number)
          ? plus
          : null;
      },
      lineMarkerChange: ({ startState, state }) =>
        startState.field(pointed) !== state.field(pointed),
      domEventHandlers: {
        mousemove(view, block) {
          pointAt(view, block.from);
          return false;
        },
        mousedown(view, block) {
          const line = view.state.doc.lineAt(block.from).number;
          if (!takes(line)) return false;
          const { from, to } = selectedLines(view.state);
          const isAll =
            !view.state.selection.main.empty &&
            from <= line &&
            line <= to &&
            takes(from) &&
            takes(to);
          writing()?.onLines(
            isAll ? { side, from, to } : { side, from: line, to: line },
          );
          return true;
        },
      },
    }),
    EditorView.domEventHandlers({
      mousemove: ({ clientX: x, clientY: y }, view) =>
        pointAt(view, view.posAtCoords({ x, y }, false)),
      mouseleave: (_, view) => pointAt(view, null),
    }),
    keymap.of([
      {
        key: "Mod-Alt-m",
        run(view) {
          if (!writing()) return false;
          writeToSelection(view, side, writing);
          return true;
        },
      },
    ]),
  ];
}

/** Writes beside the lines that are selected, or that the cursor is in. */
export function writeToSelection(
  view: EditorView,
  side: DiffSide,
  writing: () => LineWriting | undefined,
) {
  const { from, to } = selectedLines(view.state);
  const now = writing();
  const isTaken = now?.takes(side, from) && now.takes(side, to);
  now?.onLines(isTaken ? { side, from, to } : undefined);
}

/** The line of the other side at the same height, or 0 when it would be before the first one. */
function lineBeside(
  { side, line }: { side: DiffSide; line: number },
  chunks: readonly Chunk[],
  states: Readonly<Record<DiffSide, EditorState>>,
): number {
  const own = states[side].doc;
  const other = states[side === "after" ? "before" : "after"].doc;
  const position = own.line(line).from;
  let past = { own: 0, other: 0 };
  for (const chunk of chunks) {
    const [from, to, otherFrom, otherTo] =
      side === "after"
        ? [chunk.fromB, chunk.toB, chunk.fromA, chunk.toA]
        : [chunk.fromA, chunk.toA, chunk.fromB, chunk.toB];
    if (from > position) break;
    /** How many lines there are before a place, also behind the last one. */
    const before = (doc: typeof own, at: number) =>
      at > doc.length ? doc.lines : doc.lineAt(at).number - 1;
    if (position < to) {
      const start = before(other, otherFrom);
      return Math.min(
        start + line - before(own, from),
        before(other, otherTo) || start,
      );
    }
    past = { own: before(own, to), other: before(other, otherTo) };
  }
  return Math.min(line - past.own + past.other, other.lines);
}

/** What stands under the lines of the two sides. */
export class LineNotes {
  readonly #all = new Map<HTMLElement, { side: DiffSide; line: number }>();
  readonly #heights = new Map<HTMLElement, number>();
  readonly #sizes =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver((entries) => {
          let isOther = false;
          for (const { target } of entries) {
            const element = target as HTMLElement;
            if (!this.#all.has(element)) {
              this.#fit(element);
              continue;
            }
            const height = element.offsetHeight;
            // While it is out of sight it has none, and keeps the last one.
            if (!height || height === this.#heights.get(element)) continue;
            this.#heights.set(element, height);
            isOther = true;
          }
          if (isOther) this.draw();
        });

  constructor(readonly view: MergeView) {
    for (const { scrollDOM } of [view.a, view.b])
      this.#sizes?.observe(scrollDOM);
  }

  /** Makes the notes of a side as wide as what is seen of it, however long its lines are. */
  #fit(scroller: HTMLElement) {
    const gutters = scroller.querySelector<HTMLElement>(".cm-gutters");
    const left = gutters?.offsetWidth ?? 0;
    scroller.style.setProperty("--note-left", `${left}px`);
    scroller.style.setProperty(
      "--note-width",
      `${scroller.clientWidth - left}px`,
    );
  }

  add(side: DiffSide, line: number, element: HTMLElement) {
    this.#all.set(element, { side, line });
    this.#sizes?.observe(element);
    this.draw();
    return () => {
      this.#all.delete(element);
      this.#heights.delete(element);
      this.#sizes?.unobserve(element);
      this.draw();
    };
  }

  draw() {
    const { a, b } = this.view;
    const states = { before: a.state, after: b.state };
    const chunks = getChunks(b.state)?.chunks ?? [];
    const found: Record<DiffSide, Range<Decoration>[]> = {
      before: [],
      after: [],
    };
    const put = (side: DiffSide, line: number, widget: WidgetType) => {
      const { doc } = states[side];
      const at = line === 0 ? 0 : doc.line(line).to;
      const decoration = Decoration.widget({
        widget,
        block: true,
        side: line === 0 ? -1 : 1,
      });
      found[side].push(decoration.range(at));
    };
    for (const [element, { side, line }] of this.#all) {
      // The file can have become shorter since.
      if (line > states[side].doc.lines) continue;
      put(side, line, new Note(element));
      const beside = lineBeside({ side, line }, chunks, states);
      put(
        side === "after" ? "before" : "after",
        beside,
        new Room(this.#heights.get(element) ?? 0),
      );
    }
    for (const [side, view] of [
      ["before", a],
      ["after", b],
    ] as const)
      view.dispatch({
        effects: putNotes.of(Decoration.set(found[side], true)),
      });
    // It makes room of its own at each change, once both sides know their new heights.
    const { view } = this;
    const next = (editor: EditorView, write: () => void) =>
      editor.requestMeasure({ key: this, read: () => {}, write });
    next(a, () => next(b, () => view.reconfigure({})));
  }

  dispose() {
    this.#sizes?.disconnect();
  }
}
