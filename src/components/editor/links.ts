import type { Node } from "prosemirror-model";
import {
  type Command,
  type EditorState,
  Plugin,
  PluginKey,
} from "prosemirror-state";
import { Decoration, DecorationSet, type EditorView } from "prosemirror-view";
import {
  fileAddress,
  type FileLinks,
  fileOf,
  nameOfFile,
  noteOf,
} from "../markdown/fileLinks";
import { webAddress } from "../markdown/webAddress";
import { linkAt, setLink } from "./commands";
import styles from "./Editor.module.css";
import { marks } from "./schema";

interface Links {
  /** What the links to files can do, where they can do something. */
  readonly files?: FileLinks;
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

/** Where links lead to, after their words, as in a text that is only read. */
function draw(doc: Node, files?: FileLinks) {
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
            title: `Open ${file} (⌥⏎)`,
          }),
        );
    } else if (address && address !== words && address !== `${words}/`)
      text = ` (${address})`;
    if (!text) continue;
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
  }
  return DecorationSet.create(doc, shown);
}

/** Shows the file of the link that the cursor is in. */
export const openFile: Command = (state, dispatch) => {
  const file = fileOf(linkAt(state)?.href);
  const files = filesOf(state);
  if (!file || files?.states.get(file) !== "there") return false;
  if (dispatch) files.open(file);
  return true;
};

/** Says where links lead. One to a file of the code opens it when it is pressed, and no other leads anywhere. */
export const links = new Plugin<Links>({
  key: linksKey,
  state: {
    init: (_, { doc }) => ({ shown: draw(doc) }),
    apply(tr, before) {
      const change = tr.getMeta(linksKey) as Pick<Links, "files"> | undefined;
      if (!change && !tr.docChanged) return before;
      const { files } = change ?? before;
      return { files, shown: draw(tr.doc, files) };
    },
  },
  props: {
    decorations: (state) => linksKey.getState(state)?.shown,
    handleClick(view, _, event) {
      const isPlain = event.button === 0 && !event.shiftKey;
      const file = (event.target as Element).closest<HTMLElement>("[data-file]")
        ?.dataset.file;
      if (!isPlain || !file) return false;
      filesOf(view.state)?.open(file);
      return true;
    },
  },
});

/** Says what the links to files can do from now on. */
export function setFiles(view: EditorView, files?: FileLinks) {
  if (filesOf(view.state) !== files)
    view.dispatch(view.state.tr.setMeta(linksKey, { files }));
}

/** Whether there is a file to choose. */
export const hasFiles = (state: EditorState) =>
  filesOf(state)?.choose !== undefined;

/** Lets the person choose a file, and links the selected words to it, or its name. */
export async function chooseFile(view: EditorView) {
  const file = await filesOf(view.state)?.choose?.();
  if (view.isDestroyed) return;
  if (file) {
    const href = fileAddress(file);
    if (!setLink(href)(view.state, view.dispatch)) {
      const words = view.state.schema.text(nameOfFile(file), [
        marks.link.create({ href }),
      ]);
      view.dispatch(
        view.state.tr.replaceSelectionWith(words, false).scrollIntoView(),
      );
    }
  }
  view.focus();
}
