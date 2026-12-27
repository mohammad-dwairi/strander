import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  HighlightStyle,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import {
  highlightSelectionMatches,
  search,
  searchKeymap,
} from "@codemirror/search";
import { Compartment, EditorState, type Text } from "@codemirror/state";
import {
  crosshairCursor,
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  rectangularSelection,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { languageOf } from "./languages";

export interface CodeEditorProps {
  /** The name of the file, which tells the language. */
  readonly name: string;
  readonly text: string;
  readonly canWrite: boolean;
  /** Called when the person changed the text. */
  readonly onChange: () => void;
}

/** A state of the text, which costs nothing to keep and little to compare. */
export type CodeText = Text;

/**
 * An editor of a file with code. It lives longer than the view that shows it, so that the cursor, the place on the page and
 * what can be undone stay while another file is on screen.
 *
 * It takes the plain text of the clipboard alone, and draws the signs that nobody sees, such as those that turn the
 * direction of a text, so that code does what it seems to do.
 */
export interface CodeEditor {
  /** Draws the editor in an element of the page, until the function that it returns is called. */
  readonly mount: (host: HTMLElement) => () => void;
  /** The text as it is now. */
  readonly text: () => CodeText;
  /** Puts another text in its place, as one step that can be undone. What is the same stays, and the cursor with it. */
  readonly replace: (text: string) => void;
  readonly allowWriting: (canWrite: boolean) => void;
  readonly focus: () => void;
  readonly dispose: () => void;
}

/** The colours of the language, as `tokens.css` names them. */
const colours = HighlightStyle.define([
  {
    tag: [
      tags.keyword,
      tags.modifier,
      tags.operatorKeyword,
      tags.bool,
      tags.null,
      tags.self,
      tags.atom,
      tags.processingInstruction,
      tags.tagName,
      tags.standard(tags.typeName),
    ],
    color: "var(--code-keyword)",
  },
  {
    tag: [tags.string, tags.special(tags.string), tags.attributeValue],
    color: "var(--code-string)",
  },
  {
    tag: [tags.escape, tags.regexp, tags.character, tags.inserted],
    color: "var(--code-escape)",
  },
  { tag: tags.number, color: "var(--code-number)" },
  {
    tag: tags.comment,
    color: "var(--code-comment)",
    fontStyle: "italic",
  },
  {
    tag: [
      tags.function(tags.variableName),
      tags.function(tags.propertyName),
      tags.function(tags.definition(tags.variableName)),
      tags.labelName,
      tags.url,
      tags.link,
    ],
    color: "var(--code-function)",
  },
  {
    tag: [tags.meta, tags.annotation, tags.attributeName],
    color: "var(--code-annotation)",
  },
  {
    tag: [tags.propertyName, tags.constant(tags.variableName)],
    color: "var(--code-field)",
  },
  {
    tag: [tags.heading, tags.strong],
    color: "var(--text-strong)",
    fontWeight: "600",
  },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: [tags.invalid, tags.deleted], color: "var(--text-danger)" },
]);

/** The class of an editor in which something is selected. */
const SELECTING = "cm-selecting";

const look = EditorView.theme(
  {
    "&": {
      height: "100%",
      color: "var(--code-text)",
      backgroundColor: "var(--bg-panel)",
      fontSize: "13px",
    },
    "&.cm-focused": { outline: "none" },
    // Where a click puts the cursor, which is also beside a line and below the last one.
    ".cm-scroller": {
      fontFamily: 'ui-monospace, "SF Mono", Menlo, monospace',
      lineHeight: "1.6",
      cursor: "text",
    },
    ".cm-content": { padding: "8px 0", caretColor: "var(--text-strong)" },
    ".cm-line": { padding: "0 16px 0 8px" },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--text-strong)" },
    ".cm-gutters": {
      color: "var(--code-gutter)",
      backgroundColor: "var(--bg-panel)",
      border: "0",
      cursor: "default",
    },
    ".cm-lineNumbers .cm-gutterElement": {
      minWidth: "44px",
      padding: "0 6px 0 12px",
    },
    ".cm-foldGutter .cm-gutterElement": { width: "14px" },
    ".cm-activeLine": { backgroundColor: "var(--code-line)" },
    // What is selected is drawn behind the text, where the ground of a line or of a word would hide it.
    [`&.${SELECTING} .cm-activeLine, .cm-selectionMatch.cm-selectionMatch-main`]:
      {
        backgroundColor: "transparent",
      },
    ".cm-activeLineGutter": {
      color: "var(--text-default)",
      backgroundColor: "var(--code-line)",
    },
    "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground":
      { background: "var(--code-selection)" },
    ".cm-selectionMatch": { backgroundColor: "var(--code-match)" },
    "&.cm-focused .cm-matchingBracket, .cm-matchingBracket": {
      color: "inherit",
      backgroundColor: "var(--code-match)",
      outline: "1px solid var(--line-control)",
    },
    "&.cm-focused .cm-nonmatchingBracket, .cm-nonmatchingBracket": {
      color: "var(--text-danger)",
      backgroundColor: "transparent",
    },
    ".cm-foldPlaceholder": {
      padding: "0 6px",
      border: "0",
      borderRadius: "4px",
      color: "var(--text-muted)",
      backgroundColor: "var(--bg-raised)",
    },
    ".cm-specialChar": { color: "var(--text-danger)" },
    ".cm-panels": {
      color: "var(--text-default)",
      backgroundColor: "var(--bg-raised)",
    },
    ".cm-panels.cm-panels-top": { borderBottom: "1px solid var(--line-soft)" },
    ".cm-panel.cm-search": { padding: "8px 32px 8px 12px", fontSize: "13px" },
    ".cm-panel.cm-search label": { fontSize: "12px" },
    ".cm-panel.cm-search [name=close]": {
      top: "8px",
      right: "10px",
      color: "var(--text-muted)",
      fontSize: "18px",
      cursor: "default",
    },
    ".cm-textfield": {
      padding: "4px 8px",
      border: "1px solid var(--line-field)",
      borderRadius: "6px",
      color: "var(--text-strong)",
      backgroundColor: "var(--bg-field)",
      fontSize: "13px",
    },
    ".cm-button": {
      padding: "4px 10px",
      border: "1px solid var(--line-control)",
      borderRadius: "6px",
      color: "var(--text-default)",
      background: "none",
      fontSize: "12px",
    },
    ".cm-button:hover": { backgroundColor: "var(--bg-button-hover)" },
    ".cm-button:active": { background: "none" },
    ".cm-textfield:focus-visible, .cm-button:focus-visible, [name=close]:focus-visible":
      { outline: "2px solid var(--accent)", outlineOffset: "-1px" },
    ".cm-searchMatch": {
      backgroundColor: "var(--code-found)",
      outline: "none",
    },
    ".cm-searchMatch.cm-searchMatch-selected": {
      backgroundColor: "var(--code-selection)",
      outline: "1px solid var(--accent)",
    },
  },
  { dark: true },
);

export function createCodeEditor({
  name,
  text,
  canWrite,
  onChange,
}: CodeEditorProps): CodeEditor {
  const language = new Compartment();
  const writing = new Compartment();
  /** While the text comes from the file, nobody typed. */
  let isReplacing = false;
  let isDisposed = false;
  /** Where the page was, which an element outside the window forgets. */
  let kept: ReturnType<EditorView["scrollSnapshot"]> | undefined;
  const writable = (canWrite: boolean) => EditorState.readOnly.of(!canWrite);

  const view = new EditorView({
    doc: text,
    extensions: [
      EditorView.cspNonce.of(nonce()),
      lineNumbers(),
      foldGutter(),
      highlightActiveLineGutter(),
      highlightActiveLine(),
      highlightSpecialChars(),
      history(),
      drawSelection(),
      EditorView.editorAttributes.compute(
        ["selection"],
        ({ selection }): Record<string, string> =>
          selection.ranges.every(({ empty }) => empty)
            ? {}
            : { class: SELECTING },
      ),
      rectangularSelection(),
      crosshairCursor(),
      EditorState.allowMultipleSelections.of(true),
      EditorState.tabSize.of(4),
      indentUnit.of(indentOf(text)),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      highlightSelectionMatches(),
      search({ top: true }),
      keymap.of([
        ...closeBracketsKeymap,
        ...searchKeymap,
        ...historyKeymap,
        ...foldKeymap,
        ...defaultKeymap,
        indentWithTab,
      ]),
      syntaxHighlighting(colours),
      look,
      EditorView.contentAttributes.of({
        "aria-label": name,
        spellcheck: "false",
        autocorrect: "off",
        autocapitalize: "off",
      }),
      language.of([]),
      writing.of(writable(canWrite)),
      EditorView.updateListener.of(({ docChanged }) => {
        if (docChanged && !isReplacing) onChange();
      }),
    ],
  });
  void languageOf(name)
    ?.load()
    .then(
      (support) => {
        if (!isDisposed)
          view.dispatch({ effects: language.reconfigure(support) });
      },
      // Without its language, the code is there without colours.
      (error: unknown) => console.error(error),
    );

  return {
    mount(host) {
      host.append(view.dom);
      if (kept) view.dispatch({ effects: kept });
      return () => {
        if (isDisposed) return;
        kept = view.scrollSnapshot();
        view.dom.remove();
      };
    },
    text: () => view.state.doc,
    replace(text) {
      const change = difference(view.state.doc.toString(), text);
      if (!change) return;
      isReplacing = true;
      view.dispatch({ changes: change, userEvent: "input.replace" });
      isReplacing = false;
    },
    allowWriting: (canWrite) =>
      view.dispatch({ effects: writing.reconfigure(writable(canWrite)) }),
    focus: () => view.focus(),
    dispose() {
      isDisposed = true;
      view.destroy();
    },
  };
}

/** The nonce that the page's content policy gives to the styles that are added while the app runs. */
const nonce = () =>
  document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')
    ?.nonce ?? "";

/** What a step of the text is indented by, as most of its lines have it. */
export function indentOf(text: string) {
  const steps = new Map<string, number>();
  let before = 0;
  for (const [, blank] of text.slice(0, 50_000).matchAll(/^([\t ]*)\S/gm)) {
    if (blank.startsWith("\t")) {
      steps.set("\t", (steps.get("\t") ?? 0) + 1);
      continue;
    }
    const step = blank.length - before;
    before = blank.length;
    if (step < 2 || step > 8) continue;
    const unit = " ".repeat(step);
    steps.set(unit, (steps.get(unit) ?? 0) + 1);
  }
  const [most] = [...steps].sort(([, a], [, b]) => b - a);
  return most?.[0] ?? "    ";
}

/** The one stretch in which two texts differ, or nothing when they are the same. */
export function difference(from: string, to: string) {
  if (from === to) return undefined;
  const most = Math.min(from.length, to.length);
  let start = 0;
  while (start < most && from[start] === to[start]) start++;
  let end = 0;
  while (
    end < most - start &&
    from[from.length - 1 - end] === to[to.length - 1 - end]
  )
    end++;
  return {
    from: start,
    to: from.length - end,
    insert: to.slice(start, to.length - end),
  };
}
