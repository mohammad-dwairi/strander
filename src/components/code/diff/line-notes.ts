import { type Chunk, getChunks, type MergeView } from "@codemirror/merge";
import { type EditorState, type Range, StateEffect } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  type EditorView,
  WidgetType,
} from "@codemirror/view";
import type { DiffSide } from "./diff-lines";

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

export const putNotes = StateEffect.define<DecorationSet>();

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
