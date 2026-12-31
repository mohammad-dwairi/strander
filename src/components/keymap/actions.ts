import type { Chord } from './chords'

/**
 * Where a key does something. What has the focus is in one of these, or in several, one in the other, and each says so on
 * its element with `data-keys`. A key does what the innermost one says, and else what it does everywhere.
 */
export type Place =
  'everywhere' | 'text' | 'code' | 'diff' | 'canvas' | 'tour' | 'contents' | 'changes' | 'tabs' | 'tickets' | 'terminal'

interface ActionWords {
  readonly name: string
  readonly in: readonly Place[]
  /**
   * The keys that do it until the person says otherwise, the one that is shown first. That one is of IntelliJ on a Mac
   * wherever it has the same action.
   */
  readonly keys: readonly Chord[]
  /** Whether it is done again and again while the keys are held. */
  readonly repeats?: true
  /** Whether a letter alone can do it, because nobody writes there. */
  readonly isPlain?: true
}

const everywhere = ['everywhere'] as const

const text = ['text'] as const

const code = ['code'] as const

const codeOrDiff = ['code', 'diff'] as const

const canvas = ['canvas'] as const

const tour = ['tour'] as const

/** All that the person can give keys to, in the order that it is listed in. */
export const groups = [
  {
    name: 'Everywhere',
    actions: {
      searchAll: { name: 'Search everything', in: everywhere, keys: ['⇧⇧'] },
      findFile: { name: 'Find a file', in: everywhere, keys: ['⇧⌘O'] },
      findInCode: {
        name: 'Find text in the code',
        in: everywhere,
        keys: ['⇧⌘F']
      },
      back: { name: 'Back', in: everywhere, keys: ['⌘['], repeats: true },
      forward: { name: 'Forward', in: everywhere, keys: ['⌘]'], repeats: true },
      home: { name: 'Home', in: everywhere, keys: ['⇧⌘H', '⌃1'] },
      new: { name: 'New', in: everywhere, keys: ['⌘N'] },
      newScratch: { name: 'New scratch', in: everywhere, keys: ['⇧⌘N'] },
      save: { name: 'Save everything now', in: everywhere, keys: ['⌘S'] },
      settings: { name: 'Settings', in: everywhere, keys: ['⌘,'] },
      keymap: { name: 'Keyboard shortcuts', in: everywhere, keys: [] }
    }
  },
  {
    name: 'Workspaces',
    actions: {
      workspace1: { name: 'First workspace', in: everywhere, keys: ['⌃2'] },
      workspace2: { name: 'Second workspace', in: everywhere, keys: ['⌃3'] },
      workspace3: { name: 'Third workspace', in: everywhere, keys: ['⌃4'] },
      workspace4: { name: 'Fourth workspace', in: everywhere, keys: ['⌃5'] },
      workspace5: { name: 'Fifth workspace', in: everywhere, keys: ['⌃6'] },
      workspace6: { name: 'Sixth workspace', in: everywhere, keys: ['⌃7'] },
      workspace7: { name: 'Seventh workspace', in: everywhere, keys: ['⌃8'] },
      workspace8: { name: 'Eighth workspace', in: everywhere, keys: ['⌃9'] }
    }
  },
  {
    name: 'Tabs and projects',
    actions: {
      nextTab: {
        name: 'Next tab',
        in: everywhere,
        keys: ['⇧⌘]'],
        repeats: true
      },
      previousTab: {
        name: 'Previous tab',
        in: everywhere,
        keys: ['⇧⌘['],
        repeats: true
      },
      closeTab: {
        name: 'Close tab',
        in: ['everywhere', 'terminal'],
        keys: ['⌘W']
      },
      reopenTab: { name: 'Reopen the closed tab', in: everywhere, keys: [] },
      splitTab: {
        name: 'Split right, or open the tab on the other side too',
        in: everywhere,
        keys: []
      },
      moveTab: {
        name: 'Move the tab to the other side',
        in: everywhere,
        keys: []
      },
      otherSide: {
        name: 'Go to the other side',
        in: everywhere,
        keys: ['⌥⇥']
      },
      closeSplit: { name: 'Close the split', in: everywhere, keys: [] },
      nextProject: {
        name: 'Next project',
        in: everywhere,
        keys: ['⌥⌘`', '⌥⌘]'],
        repeats: true
      },
      previousProject: {
        name: 'Previous project',
        in: everywhere,
        keys: ['⌥⇧⌘`', '⌥⌘['],
        repeats: true
      },
      closeProject: { name: 'Close project', in: everywhere, keys: [] },
      openWindow: {
        name: 'Open in new window',
        in: everywhere,
        keys: ['⇧F4']
      }
    }
  },
  {
    name: 'Panels',
    actions: {
      showContents: { name: 'Contents', in: everywhere, keys: ['⌘1'] },
      showLinkedFolders: { name: 'Linked folders', in: everywhere, keys: [] },
      showTrackers: { name: 'Trackers', in: everywhere, keys: [] },
      showCode: { name: 'Code', in: everywhere, keys: [] },
      showCommit: { name: 'Commit', in: everywhere, keys: ['⌘0'] },
      showPullRequests: { name: 'Pull requests', in: everywhere, keys: [] },
      showGit: { name: 'Git', in: everywhere, keys: ['⌘9'] },
      showTerminal: { name: 'Terminal', in: everywhere, keys: ['⌥F12'] },
      hidePanels: { name: 'Hide all panels', in: everywhere, keys: ['⇧⌘F12'] }
    }
  },
  {
    name: 'Git',
    actions: {
      commit: { name: 'Commit…', in: everywhere, keys: ['⌘K'] },
      pull: { name: 'Pull', in: everywhere, keys: ['⌘T'] },
      push: { name: 'Push', in: everywhere, keys: [] },
      showDiff: { name: 'Show diff', in: ['changes'], keys: ['⌘D'] },
      rollback: { name: 'Rollback…', in: ['changes'], keys: ['⌥⌘Z'] },
      rollbackLines: {
        name: 'Rollback of the changed lines',
        in: codeOrDiff,
        keys: ['⌥⌘Z']
      },
      blame: { name: 'Show or hide Git blame', in: code, keys: [] },
      nextChange: {
        name: 'Next change',
        in: codeOrDiff,
        keys: ['F7'],
        repeats: true
      },
      previousChange: {
        name: 'Previous change',
        in: codeOrDiff,
        keys: ['⇧F7'],
        repeats: true
      },
      comment: {
        name: 'Comment on the selected lines',
        in: ['diff'],
        keys: ['⌥⌘M']
      }
    }
  },
  {
    name: 'Contents, tabs, and tickets',
    actions: {
      openBeside: {
        name: 'Open on the other side',
        in: ['contents'],
        keys: ['⇧↩']
      },
      rename: { name: 'Rename…', in: ['contents', 'tabs'], keys: ['⇧F6'] },
      duplicate: { name: 'Duplicate', in: ['contents'], keys: ['⌘D'] },
      delete: { name: 'Delete…', in: ['contents'], keys: ['⌘⌫'] },
      moveLeft: { name: 'Move left', in: ['tabs', 'tickets'], keys: ['⌥⌘←'] },
      moveRight: { name: 'Move right', in: ['tabs', 'tickets'], keys: ['⌥⌘→'] },
      moveUp: { name: 'Move up', in: ['tickets'], keys: ['⌥⌘↑'] },
      moveDown: { name: 'Move down', in: ['tickets'], keys: ['⌥⌘↓'] }
    }
  },
  {
    name: 'Writing',
    actions: {
      bold: { name: 'Bold', in: text, keys: ['⌘B'] },
      italic: { name: 'Italic', in: text, keys: ['⌘I'] },
      strikethrough: {
        name: 'Strikethrough',
        in: text,
        keys: ['⇧⌘S', '⇧⌘X']
      },
      inlineCode: { name: 'Code', in: text, keys: ['⇧⌘C', '⌘E'] },
      link: { name: 'Link', in: text, keys: ['⇧⌘U', '⌘K'] },
      openLink: { name: 'Open the link', in: text, keys: ['⌥↩'] },
      tickTask: {
        name: 'Tick a task, or write below',
        in: text,
        keys: ['⌘↩']
      },
      duplicateBlock: { name: 'Duplicate the block', in: text, keys: ['⌘D'] },
      moveBlockUp: {
        name: 'Move the block up',
        in: text,
        keys: ['⌥⇧↑', '⌥⌘↑']
      },
      moveBlockDown: {
        name: 'Move the block down',
        in: text,
        keys: ['⌥⇧↓', '⌥⌘↓']
      },
      present: {
        name: 'Present the document',
        in: ['everywhere', 'contents'],
        keys: ['⌥⌘P']
      }
    }
  },
  {
    name: 'Code',
    actions: {
      find: { name: 'Find in the file', in: codeOrDiff, keys: ['⌘F'] },
      replace: { name: 'Replace in the file', in: code, keys: ['⌘R'] },
      findNext: { name: 'Find next', in: codeOrDiff, keys: ['⌘G'] },
      findPrevious: { name: 'Find previous', in: codeOrDiff, keys: ['⇧⌘G'] },
      goToLine: { name: 'Go to a line', in: codeOrDiff, keys: ['⌘L', '⌥⌘G'] },
      matchingBracket: {
        name: 'Go to the matching bracket',
        in: codeOrDiff,
        keys: ['⌃M', '⇧⌘\\']
      },
      extendSelection: {
        name: 'Extend the selection',
        in: codeOrDiff,
        keys: ['⌥↑', '⌘I']
      },
      undoSelection: {
        name: 'Shrink the selection to the last one',
        in: code,
        keys: ['⌥↓', '⌘U']
      },
      selectLine: { name: 'Select the line', in: codeOrDiff, keys: ['⌃L'] },
      selectNextOccurrence: {
        name: 'Select the next occurrence too',
        in: codeOrDiff,
        keys: ['⌃G']
      },
      selectOccurrences: {
        name: 'Select all occurrences',
        in: codeOrDiff,
        keys: ['⌃⌘G', '⇧⌘L']
      },
      cursorAbove: {
        name: 'Add a cursor above',
        in: codeOrDiff,
        keys: ['⌥⌘↑']
      },
      cursorBelow: {
        name: 'Add a cursor below',
        in: codeOrDiff,
        keys: ['⌥⌘↓']
      },
      duplicateLine: {
        name: 'Duplicate the line or the selection',
        in: code,
        keys: ['⌘D']
      },
      deleteLine: { name: 'Delete the line', in: code, keys: ['⌘⌫'] },
      moveLineUp: { name: 'Move the line up', in: code, keys: ['⌥⇧↑'] },
      moveLineDown: { name: 'Move the line down', in: code, keys: ['⌥⇧↓'] },
      newLine: { name: 'Start a new line', in: code, keys: ['⇧↩', '⌘↩'] },
      commentLine: { name: 'Comment out the line', in: code, keys: ['⌘/'] },
      commentBlock: {
        name: 'Comment out the selection',
        in: code,
        keys: ['⌥⌘/', '⌃⇧A']
      },
      indentLines: {
        name: 'Indent the lines as the code says',
        in: code,
        keys: ['⌃⌥I', '⌥⌘\\']
      },
      fold: { name: 'Collapse', in: code, keys: ['⌘−'] },
      unfold: { name: 'Expand', in: code, keys: ['⌘+'] },
      foldAll: { name: 'Collapse all', in: code, keys: ['⇧⌘−'] },
      unfoldAll: { name: 'Expand all', in: code, keys: ['⇧⌘+'] }
    }
  },
  {
    name: 'Canvas',
    actions: {
      canvasSelect: { name: 'Select', in: canvas, keys: ['V'], isPlain: true },
      canvasHand: { name: 'Hand', in: canvas, keys: ['H'], isPlain: true },
      canvasCard: {
        name: 'Add a card',
        in: canvas,
        keys: ['N', 'T'],
        isPlain: true
      },
      canvasSheet: {
        name: 'Add a sheet',
        in: canvas,
        keys: ['P'],
        isPlain: true
      },
      canvasStep: {
        name: 'Add a step',
        in: canvas,
        keys: ['R'],
        isPlain: true
      },
      canvasDecision: {
        name: 'Add a decision',
        in: canvas,
        keys: ['D'],
        isPlain: true
      },
      canvasEnd: {
        name: 'Add a start or end',
        in: canvas,
        keys: ['O'],
        isPlain: true
      },
      canvasLine: {
        name: 'Draw a line',
        in: canvas,
        keys: ['A'],
        isPlain: true
      },
      canvasGroup: {
        name: 'Add a group',
        in: canvas,
        keys: ['F'],
        isPlain: true
      },
      canvasShape: {
        name: 'Add a shape',
        in: canvas,
        keys: ['S'],
        isPlain: true
      },
      canvasItem: {
        name: 'Add an item',
        in: canvas,
        keys: ['I'],
        isPlain: true
      },
      groupCards: { name: 'Group', in: canvas, keys: ['⌘G'], isPlain: true },
      duplicateCards: {
        name: 'Duplicate',
        in: canvas,
        keys: ['⌘D'],
        isPlain: true
      },
      zoomIn: {
        name: 'Zoom in',
        in: canvas,
        keys: ['⌘+', '⇧⌘+'],
        repeats: true,
        isPlain: true
      },
      zoomOut: {
        name: 'Zoom out',
        in: canvas,
        keys: ['⌘−'],
        repeats: true,
        isPlain: true
      },
      zoomReset: {
        name: 'Reset zoom',
        in: canvas,
        keys: ['⌘0'],
        isPlain: true
      },
      zoomToFit: {
        name: 'Zoom to fit',
        in: canvas,
        keys: ['⇧1'],
        isPlain: true
      },
      zoomToSelection: {
        name: 'Zoom to selection',
        in: canvas,
        keys: ['⇧2'],
        isPlain: true
      },
      dots: {
        name: 'Dots in the background',
        in: canvas,
        keys: ['⌘’'],
        isPlain: true
      }
    }
  },
  {
    name: 'Tour of code',
    actions: {
      nextStep: { name: 'Next step', in: tour, keys: ['→'], repeats: true, isPlain: true },
      previousStep: { name: 'Previous step', in: tour, keys: ['←'], repeats: true, isPlain: true }
    }
  },
  {
    name: 'Terminal',
    actions: {
      newTerminal: { name: 'New terminal', in: ['terminal'], keys: ['⌘T'] }
    }
  }
] as const satisfies readonly {
  readonly name: string
  readonly actions: Readonly<Record<string, ActionWords>>
}[]

type KeysOf<Union> = Union extends unknown ? keyof Union : never

export type ActionId = KeysOf<(typeof groups)[number]['actions']>

export interface Action extends ActionWords {
  readonly id: ActionId
  readonly group: string
}

/** What leads to the workspaces beside Home, in their order. */
export const workspaceActions = [
  'workspace1',
  'workspace2',
  'workspace3',
  'workspace4',
  'workspace5',
  'workspace6',
  'workspace7',
  'workspace8'
] as const satisfies readonly ActionId[]

export const actions: ReadonlyMap<ActionId, Action> = new Map(
  groups.flatMap(({ name: group, actions }) =>
    Object.entries<ActionWords>(actions).map(([id, words]): [ActionId, Action] => [
      id as ActionId,
      { ...words, id: id as ActionId, group }
    ])
  )
)

/** What is the same everywhere on a Mac, or depends on where it is pressed. It is listed, so that nobody looks for it in vain. */
export const fixed = [
  { name: 'Undo', keys: '⌘Z' },
  { name: 'Redo', keys: '⇧⌘Z' },
  { name: 'Menu of what has the focus', keys: '⇧F10' },
  { name: 'Commit, or send a comment', keys: '⌘↩' },
  { name: 'Remove what is selected on a canvas', keys: '⌫' },
  { name: 'Delete the selected files of a codebase', keys: '⌫ or ⌦' },
  { name: 'Next screen while presenting', keys: '→' },
  { name: 'Previous screen while presenting', keys: '←' },
  { name: 'Pointer while presenting', keys: 'P' },
  { name: 'Draw while presenting', keys: 'D' },
  { name: 'Clear the drawing while presenting', keys: 'C' },
  { name: 'Close what is in front', keys: '⎋' }
] as const
