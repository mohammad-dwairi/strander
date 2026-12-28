import type { Node } from "prosemirror-model";
import {
  type Command,
  type EditorState,
  Plugin,
  PluginKey,
} from "prosemirror-state";
import { Decoration, DecorationSet, type EditorView } from "prosemirror-view";
import { type FileLinks, fileOf, linesAt, noteOf } from "../markdown/fileLinks";
import { isOwn, type Live } from "../markdown/live";
import { noteOfRecord, recordAt } from "../markdown/recordLinks";
import { webAddress } from "../markdown/webAddress";
import { linkAt, putLink } from "./commands";
import { shownKeys } from "../keymap/keymap";
import styles from "./Editor.module.css";
import { marks } from "./schema";

interface Links {
  /** What the links to files can do, where they can do something. */
  readonly files?: FileLinks;
  /** The same for the links to records. */
  readonly live?: Live;
  readonly shown: DecorationSet;
}

const linksKey = new PluginKey<Links>("links");

const filesOf = (state: EditorState) => linksKey.getState(state)?.files;

/** Every link, with its words and where it is. */
function linksIn(doc: Node) {
  const all: { from: number; to: number; href: string; words: string }[] = [];
  doc.descendants((node, at, parent, place) => {
    const link = marks.link.isInSet(node.marks);
    if (!link) return;
    const { href } = link.attrs as { href: string };
    const to = at + node.nodeSize;
    // One link can be in more than one piece, such as one that is bold in part.
    const before = place > 0 && parent!.child(place - 1);
    const last = all.at(-1);
    if (before && last && link.isInSet(before.marks)) {
      last.to = to;
      last.words += node.textContent;
    } else all.push({ from: at, to, href, words: node.textContent });
  });
  return all;
}

/** The files that the links of a text lead to. */
export const linkedFiles = (doc: Node) =>
  linksIn(doc).flatMap(({ href }) => fileOf(href) ?? []);

/** What opens the menu of a link, which the editor draws: a press on the words leads to what they name. */
function optionsButton() {
  const button = document.createElement("button");
  button.type = "button";
  button.tabIndex = -1;
  button.className = styles.options;
  // The focus stays in the text, and comes back to it from the menu.
  button.addEventListener("mousedown", (event) => event.preventDefault());
  button.contentEditable = "false";
  button.dataset.linkOptions = "";
  button.setAttribute("aria-label", "Link options");
  button.title = "Link options (⇧F10)";
  return button;
}

const openWords = (name: string) => {
  const keys = shownKeys("openLink");
  return `Open ${name}${keys ? ` (${keys})` : ""}`;
};

/** Where links lead to, after their words, as in a text that is only read. */
function draw(doc: Node, files?: FileLinks, live?: Live) {
  const shown: Decoration[] = [];
  for (const { from, to, href, words } of linksIn(doc)) {
    const file = fileOf(href);
    const address = webAddress(href);
    let text = "";
    if (file) {
      const state = files?.states.get(file);
      text = noteOf(file, words, state);
      if (state === "there")
        shown.push(
          Decoration.inline(from, to, {
            class: styles.file,
            "data-file": file,
            "data-line": String(linesAt(href)?.from ?? ""),
            title: openWords(file),
          }),
        );
    } else if (recordAt(href)) {
      const name = live?.names.get(href);
      text = noteOfRecord(words, name);
      if (name)
        shown.push(
          Decoration.inline(from, to, {
            class: styles.file,
            "data-record": href,
            title: openWords(name),
          }),
        );
    } else if (address && address !== words && address !== `${words}/`)
      text = ` (${address})`;
    if (text)
      shown.push(
        Decoration.widget(
          to,
          () => {
            const element = document.createElement("span");
            element.className = styles.address;
            element.textContent = text;
            return element;
          },
          { side: 1, marks: [], key: text, ignoreSelection: true },
        ),
      );
    if (live && isOwn(href))
      shown.push(
        Decoration.widget(to, optionsButton, {
          side: 2,
          marks: [],
          key: "options",
          ignoreSelection: true,
          // The cursor stays where it is.
          stopEvent: () => true,
        }),
      );
  }
  return DecorationSet.create(doc, shown);
}

/** The addresses of the records that the links of a text lead to. */
export const linkedRecords = (doc: Node) =>
  linksIn(doc).flatMap(({ href }) => (recordAt(href) ? [href] : []));

/** Shows the file or the record of the link that the cursor is in. */
export const openLink: Command = (state, dispatch) => {
  const href = linkAt(state)?.href;
  const live = liveIn(state);
  if (href && live?.names.get(href)) {
    if (dispatch) live.open(href);
    return true;
  }
  const file = fileOf(href);
  const files = filesOf(state);
  if (!file || files?.states.get(file) !== "there") return false;
  if (dispatch) files.open(file, linesAt(href)?.from);
  return true;
};

/** Says where links lead. One to a file of the code or to a record opens it when it is pressed, and no other leads anywhere. */
export const links = new Plugin<Links>({
  key: linksKey,
  state: {
    init: (_, { doc }) => ({ shown: draw(doc) }),
    apply(tr, before) {
      const change = tr.getMeta(linksKey) as
        Pick<Links, "files" | "live"> | undefined;
      if (!change && !tr.docChanged) return before;
      const { files, live } = change ?? before;
      return { files, live, shown: draw(tr.doc, files, live) };
    },
  },
  props: {
    decorations: (state) => linksKey.getState(state)?.shown,
    handleClick(view, _, event) {
      const isPlain = event.button === 0 && !event.shiftKey;
      const { file, line, record } =
        (event.target as Element).closest<HTMLElement>(
          "[data-file], [data-record]",
        )?.dataset ?? {};
      if (!isPlain || !(file || record)) return false;
      if (file) filesOf(view.state)?.open(file, Number(line) || undefined);
      else liveIn(view.state)?.open(record!);
      return true;
    },
  },
});

/** Says what the links can do from now on. */
export function setLinks(view: EditorView, files?: FileLinks, live?: Live) {
  const before = linksKey.getState(view.state);
  if (before?.files !== files || before?.live !== live)
    view.dispatch(view.state.tr.setMeta(linksKey, { files, live }));
}

/** What the links to what is in Strander can do in a text. */
export const liveIn = (state: EditorState) => linksKey.getState(state)?.live;

/** Lets the person choose what to link to, and links the selected words to it, or its name. */
export async function chooseLink(view: EditorView) {
  const link = await liveIn(view.state)?.choose(linkAt(view.state)?.href);
  // The person can be elsewhere by then.
  if (view.isDestroyed) return;
  if (link) putLink(link)(view.state, view.dispatch);
  view.focus();
}
