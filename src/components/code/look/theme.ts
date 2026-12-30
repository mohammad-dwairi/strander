import { EditorView } from '@codemirror/view'

/** The class of an editor in which something is selected. */
export const SELECTING = 'cm-selecting'

/** The look of whatever shows code. */
export const look = EditorView.theme(
  {
    '&': {
      height: '100%',
      color: 'var(--code-text)',
      backgroundColor: 'var(--code-ground)',
      // In a text that is presented it grows with the words around it.
      fontSize: 'var(--code-size, 13px)'
    },
    '&.cm-focused': { outline: 'none' },
    // Where a click puts the cursor, which is also beside a line and below the last one.
    '.cm-scroller': {
      fontFamily: 'ui-monospace, "SF Mono", Menlo, monospace',
      lineHeight: '1.6154',
      cursor: 'text'
    },
    '.cm-content': { padding: '8px 0', caretColor: 'var(--text-strong)' },
    '.cm-line': { padding: '0 16px 0 6px' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--text-strong)' },
    '.cm-gutters': {
      color: 'var(--code-gutter)',
      backgroundColor: 'var(--code-ground)',
      border: '0',
      cursor: 'default'
    },
    '.cm-lineNumbers .cm-gutterElement': {
      minWidth: '44px',
      padding: '0 8px 0 12px'
    },
    '.cm-foldGutter .cm-gutterElement': { width: '12px' },
    '.cm-activeLine': { backgroundColor: 'var(--code-line)' },
    // What is selected is drawn behind the text, where the ground of a line or of a word would hide it.
    [`&.${SELECTING} .cm-activeLine, .cm-selectionMatch.cm-selectionMatch-main`]: {
      backgroundColor: 'transparent'
    },
    '.cm-activeLineGutter': {
      color: 'var(--code-text)',
      backgroundColor: 'var(--code-line)'
    },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': {
      background: 'var(--code-selection)'
    },
    '.cm-selectionMatch': { borderRadius: '2px', backgroundColor: 'var(--code-match)' },
    '&.cm-focused .cm-matchingBracket, .cm-matchingBracket': {
      color: 'inherit',
      borderRadius: '2px',
      backgroundColor: 'var(--code-match)',
      boxShadow: 'inset 0 0 0 1px var(--line-control)'
    },
    '&.cm-focused .cm-nonmatchingBracket, .cm-nonmatchingBracket': {
      color: 'var(--text-danger)',
      backgroundColor: 'transparent'
    },
    '.cm-foldPlaceholder': {
      padding: '0 6px',
      border: '0',
      borderRadius: '3px',
      color: 'var(--text-muted)',
      backgroundColor: 'var(--bg-raised)'
    },
    '.cm-specialChar': { color: 'var(--text-danger)' },
    '.cm-panels': {
      color: 'var(--text-default)',
      backgroundColor: 'var(--bg-raised)'
    },
    '.cm-panels.cm-panels-top': { borderBottom: '1px solid var(--line-soft)' },
    '.cm-panel.cm-search': { padding: '8px 32px 8px 12px', fontSize: '13px' },
    '.cm-panel.cm-search label': { fontSize: '12px' },
    '.cm-panel.cm-search [name=close]': {
      top: '8px',
      right: '10px',
      color: 'var(--text-muted)',
      fontSize: '18px',
      cursor: 'default'
    },
    '.cm-textfield': {
      padding: '4px 8px',
      border: '1px solid var(--line-field)',
      borderRadius: '6px',
      color: 'var(--text-strong)',
      backgroundColor: 'var(--bg-field)',
      fontSize: '13px'
    },
    '.cm-button': {
      padding: '4px 10px',
      border: '1px solid var(--line-control)',
      borderRadius: '6px',
      color: 'var(--text-default)',
      background: 'none',
      fontSize: '12px'
    },
    '.cm-button:hover': { backgroundColor: 'var(--bg-button-hover)' },
    '.cm-button:active': { background: 'none' },
    '.cm-textfield:focus-visible, .cm-button:focus-visible, [name=close]:focus-visible': {
      outline: '2px solid var(--accent)',
      outlineOffset: '-1px'
    },
    '.cm-searchMatch': {
      borderRadius: '2px',
      backgroundColor: 'var(--code-found)',
      outline: 'none'
    },
    '.cm-searchMatch.cm-searchMatch-selected': {
      backgroundColor: 'var(--code-found-now)'
    },
    // Its ground is as bright in both themes, whatever the colours of the words on it are.
    '.cm-searchMatch-selected, .cm-searchMatch-selected *': { color: 'var(--code-on-found)' }
  },
  { dark: true }
)
