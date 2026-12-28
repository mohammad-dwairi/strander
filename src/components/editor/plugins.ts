import { history, redo, undo } from "prosemirror-history";
import { undoInputRule } from "prosemirror-inputrules";
import { keymap } from "prosemirror-keymap";
import { Fragment, type Node, Slice } from "prosemirror-model";
import {
  type Command,
  NodeSelection,
  Plugin,
  PluginKey,
  Selection,
} from "prosemirror-state";
import { Decoration, DecorationSet, type EditorView } from "prosemirror-view";
import { baseKeymap, chainCommands } from "prosemirror-commands";
import type { ActionId } from "../keymap/actions";
import { actionIn } from "../keymap/keymap";
import { readSyntaxAside } from "../markdown/readAside";
import { readSyntax } from "../markdown/tree";
import { SHORT } from "../markdown/useTree";
import { isTextLine } from "./blocks";
import {
  backspace,
  isBlockKind,
  breakLine,
  duplicateBlock,
  enter,
  goBelow,
  indent,
  inTurn,
  moveBlock,
  onBlock,
  outdent,
  selectBlock,
  toggle,
  toggleTask,
  toggleTaskAround,
  turnInto,
  walk,
} from "./commands";
import styles from "./Editor.module.css";
import { boxLooks } from "./looks";
import {
  cellAt,
  clearCells,
  clearSelectedCells,
  gridIn,
  pasteGrid,
  wholeTables,
} from "./table";
import { isDiagram } from "../diagram/Diagram";
import { isDrawn, type TableLook } from "../markdown/tableLooks";
import { findKinds, type Offer, type Offered } from "./kinds";
import { chooseLink, links, openLink } from "./links";
import { marked } from "./marked";
import { open, type ReadOptions } from "./read";
import { markdownRules } from "./rules";
import { marks, nodes, schema } from "./schema";
import { isOnEmptyLine } from "./steps";
import { writeBlocks } from "./write";

/** What a text cannot hold, and a paste can bring: control characters but line ends and tabs. */
// eslint-disable-next-line no-control-regex
const controls = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g;

/** The menu that "/" opens: where the sign is, what is typed after it, and which kind is chosen. */
export interface Slash {
  readonly from: number;
  readonly query: string;
  readonly chosen: number;
}

export const slashKey = new PluginKey<Slash | undefined>("slash");

type SlashChange = { from: number } | { chosen: number } | "close";

/** Puts a kind of block in the place of "/" and what was typed after it. */
export function pickKind(view: EditorView, kind: Offered) {
  const slash = slashKey.getState(view.state);
  if (!slash) return;
  const { head } = view.state.selection;
  const clear: Command = (state, step) => {
    step?.(state.tr.delete(slash.from, head));
    return true;
  };
  if (isBlockKind(kind.id)) {
    inTurn(clear, turnInto[kind.id])(view.state, view.dispatch);
    view.focus();
    return;
  }
  clear(view.state, view.dispatch);
  view.focus();
  void chooseLink(view);
}

function slashMenu(offer: Offer) {
  return new Plugin<Slash | undefined>({
    key: slashKey,
    state: {
      init: () => undefined,
      apply(tr, before, _, state) {
        const change = tr.getMeta(slashKey) as SlashChange | undefined;
        if (change === "close") return undefined;
        if (change && "from" in change)
          return { from: change.from, query: "", chosen: 0 };
        if (!before) return undefined;
        const from = tr.mapping.map(before.from, -1);
        const { $head, empty, head } = state.selection;
        const isIn = empty && head > from && $head.start() <= from;
        const typed = isIn ? state.doc.textBetween(from, head) : "";
        if (!/^\/[^\s/][^/]*$|^\/$/.test(typed)) return undefined;
        const query = typed.slice(1);
        if (findKinds(offer, query).length === 0) return undefined;
        if (change) return { from, query, chosen: change.chosen };
        return {
          from,
          query,
          chosen: query === before.query ? before.chosen : 0,
        };
      },
    },
    props: {
      // Only a "/" that is typed opens the menu, at the start of a word: never one that is there already.
      handleTextInput(view, from, to, text) {
        const { $from } = view.state.selection;
        const before = $from.parent.textBetween(
          0,
          $from.parentOffset,
          " ",
          " ",
        );
        const isLine = isTextLine($from.parent.type);
        const isInCode = marks.code.isInSet($from.marks());
        if (text !== "/" || !isLine || isInCode || !/(^|\s)$/.test(before))
          return false;
        view.dispatch(
          view.state.tr.insertText("/", from, to).setMeta(slashKey, { from }),
        );
        return true;
      },
      handleKeyDown(view, event) {
        const slash = slashKey.getState(view.state);
        // An input method that composes a word takes these keys itself.
        if (!slash || event.isComposing) return false;
        const kinds = findKinds(offer, slash.query);
        const go = (change: SlashChange) => {
          view.dispatch(view.state.tr.setMeta(slashKey, change));
          return true;
        };
        const { chosen } = slash;
        const { length } = kinds;
        switch (event.key) {
          case "ArrowDown":
            return go({ chosen: (chosen + 1) % length });
          case "ArrowUp":
            return go({ chosen: (chosen + length - 1) % length });
          case "Escape":
            return go("close");
          case "Enter":
          case "Tab":
            pickKind(view, kinds[chosen]);
            return true;
        }
        return false;
      },
    },
  });
}

const focusKey = new PluginKey<boolean>("focus");

/** Whether the person writes in it. The browser tells no view of the state about it. */
const focus = new Plugin<boolean>({
  key: focusKey,
  state: {
    init: () => false,
    apply: (tr, before) =>
      (tr.getMeta(focusKey) as boolean | undefined) ?? before,
  },
  props: {
    handleDOMEvents: {
      focus: (view) => {
        view.dispatch(view.state.tr.setMeta(focusKey, true));
      },
      blur: (view) => {
        const tr = view.state.tr.setMeta(focusKey, false);
        view.dispatch(tr.setMeta(slashKey, "close"));
      },
    },
  },
});

export const hasFocus = (state: Parameters<typeof focusKey.getState>[0]) =>
  focusKey.getState(state) ?? false;

const HINT = "Write, or press / to add something";

/** What an empty text asks for, what an empty line offers, and which block of Markdown is open to write in. */
const hints = (placeholder: string) =>
  new Plugin({
    props: {
      decorations(state) {
        const { doc, selection } = state;
        const { $from, empty } = selection;
        const around = (
          at: number,
          node: Node,
          attrs: Record<string, string>,
        ) =>
          DecorationSet.create(doc, [
            Decoration.node(at, at + node.nodeSize, attrs),
          ]);
        const [only] = doc.children;
        const isEmpty =
          doc.childCount === 1 &&
          only.type === nodes.paragraph &&
          only.content.size === 0;
        if (isEmpty)
          return around(0, only, {
            class: styles.empty,
            "data-placeholder": placeholder,
          });
        if (!hasFocus(state) || $from.depth === 0) return null;
        const { parent } = $from;
        if (parent.type === nodes.source || isDrawnCode(parent))
          return around($from.before(), parent, { class: styles.open });
        const cell = cellAt($from);
        if (cell) return around(cell.at, cell.table, { class: styles.open });
        const isLine = empty && isOnEmptyLine($from);
        return isLine
          ? around($from.before(), parent, {
              class: styles.empty,
              "data-placeholder": HINT,
            })
          : null;
      },
    },
  });

/**
 * What a pasted text is, with its ends open where they are lines, so that they go on in the line that is there. The
 * blanks at its ends, which are none of its Markdown, stay between the words.
 */
function sliceOf(doc: Node, text: string) {
  const isLine = (node: Node | null) => node?.type === nodes.paragraph;
  const [isOpen, isOpenAtEnd] = [isLine(doc.firstChild), isLine(doc.lastChild)];
  const [before] = /^ */.exec(text)!;
  const [after] = / *$/.exec(text)!;
  let { content } = doc;
  const put = (place: number, words: string, isFirst: boolean) => {
    const line = content.child(place);
    const blank = Fragment.from(schema.text(words));
    const { content: old } = line;
    const all = isFirst ? blank.append(old) : old.append(blank);
    content = content.replaceChild(place, line.copy(all));
  };
  if (isOpen && before) put(0, before, true);
  if (isOpenAtEnd && after) put(content.childCount - 1, after, false);
  return new Slice(content, isOpen ? 1 : 0, isOpenAtEnd ? 1 : 0);
}

/** A text whose Markdown cannot be read, line by line. */
const linesOf = (text: string) =>
  nodes.doc.create(
    null,
    text
      .split(/\n+/)
      .map((line) =>
        nodes.paragraph.create(null, line ? schema.text(line) : []),
      ),
  );

/**
 * Takes the words of the clipboard, and nothing else of it: they are read as Markdown, and the HTML beside them never
 * is, because it is a page that somebody else wrote.
 */
function paste(
  view: EditorView,
  clipboard: DataTransfer,
  options: ReadOptions,
) {
  const text = clipboard
    .getData("text/plain")
    .replace(/\r\n?/g, "\n")
    .replace(controls, "");
  if (!text) return;
  const { state } = view;
  if (state.selection.$from.parent.type.spec.code) {
    view.dispatch(state.tr.insertText(text).scrollIntoView());
    return;
  }
  const { $from } = state.selection;
  // Or on a block that is selected as a whole, which it takes the place of.
  const isOnFreeLine = $from.depth === 0 || isOnEmptyLine($from);
  const grid = gridIn(text);
  const cells = grid && pasteGrid(view.state, grid);
  if (cells) return view.dispatch(cells);
  if (cellAt(view.state.selection.$from))
    // A cell holds one line.
    return view.dispatch(
      (clearCells(view.state) ?? view.state.tr)
        .insertText(text.trim().replace(/\s+/g, " "))
        .scrollIntoView(),
    );
  // A link alone goes on in the words around it, and is shown as what it leads to on a line of its own, as `putLink` has it.
  const hasLive =
    options.hasLive && (isOnFreeLine || text.trim().includes("\n"));
  const insert = (doc: Node) => {
    if (view.isDestroyed) return;
    const { tr } = view.state;
    view.dispatch(tr.replaceSelection(sliceOf(doc, text)).scrollIntoView());
  };
  if (text.length > SHORT) {
    const { signal } = new AbortController();
    void readSyntaxAside(signal, text).then((syntax) =>
      insert(
        syntax
          ? open(text, syntax, { ...options, hasLive }).doc
          : linesOf(text),
      ),
    );
    return;
  }
  try {
    insert(open(text, readSyntax(text), { ...options, hasLive }).doc);
  } catch {
    insert(linesOf(text));
  }
}

/** A part of the text as Markdown, or as its words alone when it is within one line. */
export function clipboardText({ content, openStart, openEnd }: Slice): string {
  let inner = content;
  let depth = Math.min(openStart, openEnd);
  while (depth > 0 && inner.childCount === 1) {
    inner = inner.firstChild!.content;
    depth -= 1;
  }
  const [first] = inner.content;
  if (!first) return "";
  if (first.type === nodes.table_row)
    return inner.content
      .map((row) => row.children.map((cell) => cell.textContent).join("\t"))
      .join("\n");
  if (first.type === nodes.table_cell)
    return inner.content.map((cell) => cell.textContent).join("\t");
  if (first.type === nodes.step)
    return writeBlocks(Fragment.from(nodes.walkthrough.create(null, inner)));
  if (first.isInline) return inner.textBetween(0, inner.size, "\n", "\n");
  return writeBlocks(
    first.type === nodes.list_item
      ? Fragment.from(nodes.bullet_list.create(null, inner))
      : inner,
  );
}

const isDrawnCode = (node?: Node | null) =>
  node?.type === nodes.code_block &&
  isDiagram(node.attrs.language, node.textContent);

const isDrawnTable = (node?: Node | null) =>
  node?.type === nodes.table && isDrawn(node.attrs.look as TableLook | null);

/** Into the Markdown of a block that is drawn, the code of a diagram or the cells of a chart: the arrow keys would pass over it. */
const enterSource =
  (by: -1 | 1): Command =>
  (state, dispatch, view) => {
    const { $head, empty } = state.selection;
    if (!empty || $head.depth === 0) return false;
    if (!view?.endOfTextblock(by < 0 ? "up" : "down")) return false;
    // Only from the last line of what comes before it, which can be a list.
    for (let depth = 1; depth < $head.depth; depth += 1) {
      const edge = by < 0 ? 0 : $head.node(depth).childCount - 1;
      if ($head.index(depth) !== edge) return false;
    }
    const edge = by < 0 ? $head.before(1) : $head.after(1);
    const { nodeBefore, nodeAfter } = state.doc.resolve(edge);
    const node = by < 0 ? nodeBefore : nodeAfter;
    if (
      node?.type !== nodes.source &&
      !isDrawnCode(node) &&
      !isDrawnTable(node)
    )
      return false;
    const at = by < 0 ? edge - 1 : edge + 1;
    dispatch?.(
      state.tr
        .setSelection(Selection.near(state.doc.resolve(at), by))
        .scrollIntoView(),
    );
    return true;
  };

/** What the person can give other keys to. The link is in `FormatBar.tsx`, which asks for its address. */
const actions: { readonly [Id in ActionId]?: Command } = {
  bold: toggle("strong"),
  italic: toggle("emphasis"),
  inlineCode: toggle("code"),
  strikethrough: toggle("strike"),
  duplicateBlock: onBlock(duplicateBlock),
  moveBlockUp: moveBlock(-1),
  moveBlockDown: moveBlock(1),
  openLink,
  tickTask: chainCommands(toggleTaskAround, goBelow, baseKeymap["Mod-Enter"]),
};

/** Without what `actions` has, which would stay on its first keys too. */
const plainKeymap = Object.fromEntries(
  Object.entries(baseKeymap).filter(
    ([key]) => key !== "Mod-Enter" && key !== "Ctrl-Enter",
  ),
);

const actionKeys = new Plugin({
  props: {
    attributes: { "data-keys": "text" },
    handleKeyDown(view, event) {
      const id = actionIn("text", event);
      const command = id && actions[id];
      return command?.(view.state, view.dispatch, view) ?? false;
    },
  },
});

/** The keys of every text, which stay as they are. */
const keys: Record<string, Command> = {
  "Mod-z": undo,
  "Shift-Mod-z": redo,
  "Mod-y": redo,
  "Shift-Enter": breakLine,
  Enter: enter,
  Backspace: chainCommands(undoInputRule, backspace, baseKeymap.Backspace),
  Tab: indent,
  "Shift-Tab": outdent,
  Delete: chainCommands(clearSelectedCells, baseKeymap.Delete),
  Escape: selectBlock,
  ArrowDown: chainCommands(walk(1), enterSource(1), (state, dispatch, view) =>
    // Down from the last line of the last block.
    view?.endOfTextblock("down") ? goBelow(state, dispatch) : false,
  ),
  ArrowUp: chainCommands(walk(-1), enterSource(-1)),
};

/** What is done with a block as a whole: a press ticks a task, and nothing takes a block away by accident. */
const presses = new Plugin({
  props: {
    // Typing over a block that is selected whole would take it away.
    handleTextInput(view, _from, _to, text) {
      const cells = clearCells(view.state);
      if (cells) view.dispatch(cells.insertText(text));
      return (
        cells !== undefined || view.state.selection instanceof NodeSelection
      );
    },
    handleDOMEvents: {
      mousedown(view, event) {
        const box = (event.target as Element).closest("[role=checkbox]");
        if (!box) return false;
        event.preventDefault();
        const at = view.posAtDOM(box.parentElement!, 0) - 1;
        const $in = view.state.doc.resolve(at + 1);
        for (let depth = $in.depth; depth > 0; depth -= 1)
          if ($in.node(depth).type === nodes.list_item) {
            view.dispatch(toggleTask(view.state, $in.before(depth)));
            break;
          }
        return true;
      },
      // Blocks are moved by their handle. What is dropped from elsewhere is not taken.
      dragstart: (_, event) => {
        event.preventDefault();
        return true;
      },
      drop: (_, event) => {
        event.preventDefault();
        return true;
      },
    },
  },
});

export interface PluginOptions extends ReadOptions, Offer {
  readonly placeholder: string;
}

export const pluginsFor = ({
  level,
  hasScreens,
  hasLive,
  keepsLines,
  placeholder,
}: PluginOptions) => [
  links,
  slashMenu({ level, hasScreens, hasLive }),
  new Plugin({
    props: {
      handleDOMEvents: {
        // Before ProseMirror hears of it, which would parse the HTML of the clipboard.
        paste(view, event) {
          event.preventDefault();
          if (event.clipboardData)
            paste(view, event.clipboardData, { keepsLines, hasLive });
          return true;
        },
      },
      clipboardTextSerializer: clipboardText,
    },
  }),
  markdownRules(level),
  actionKeys,
  keymap(keys),
  keymap(plainKeymap),
  history(),
  focus,
  marked,
  boxLooks,
  wholeTables,
  hints(placeholder),
  presses,
];

/** Goes on below the last block, for a press under the text. */
export function writeBelow(view: EditorView) {
  const { state } = view;
  const last = state.doc.lastChild!;
  const { tr } = state;
  const isFree = last.type === nodes.paragraph && last.content.size === 0;
  if (!isFree) tr.insert(state.doc.content.size, nodes.paragraph.create());
  view.dispatch(tr.setSelection(Selection.atEnd(tr.doc)).scrollIntoView());
  view.focus();
}
