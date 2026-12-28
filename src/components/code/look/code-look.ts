import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { highlightSelectionMatches, search } from "@codemirror/search";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  highlightSpecialChars,
  lineNumbers,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { languageOf } from "../languages";

/** The colours of the language, as `code-themes.css` names them. */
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
      backgroundColor: "var(--code-ground)",
      // In a text that is presented it grows with the words around it.
      fontSize: "var(--code-size, 13px)",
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
      backgroundColor: "var(--code-ground)",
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
      color: "var(--code-text)",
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

/** The nonce that the page's content policy gives to the styles that are added while the app runs. */
const nonce = () =>
  document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')
    ?.nonce ?? "";

/** What everything that shows code has: its look, its language, and the signs that nobody sees drawn. */
export function shownCode(name: string) {
  const language = new Compartment();
  const extensions: Extension = [
    EditorView.cspNonce.of(nonce()),
    lineNumbers(),
    highlightSpecialChars(),
    drawSelection(),
    EditorView.editorAttributes.compute(
      ["selection"],
      ({ selection }): Record<string, string> =>
        selection.ranges.every(({ empty }) => empty)
          ? {}
          : { class: SELECTING },
    ),
    EditorState.tabSize.of(4),
    highlightSelectionMatches(),
    search({ top: true }),
    syntaxHighlighting(colours),
    look,
    language.of([]),
  ];
  return {
    extensions,
    /** Gives an editor its language once that is read. Without it, the code is there without colours. */
    async colour(view: EditorView, isDisposed: () => boolean) {
      try {
        const support = await languageOf(name)?.load();
        if (support && !isDisposed())
          view.dispatch({ effects: language.reconfigure(support) });
      } catch (error) {
        console.error(error);
      }
    },
  };
}
