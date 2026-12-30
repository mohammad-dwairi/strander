import type { Screen } from '@components/terminal'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CommandError } from '@ipc/types/command-error'
import type { KnownApp } from '@ipc/types/known-app'

export interface OpenTerminal {
  readonly id: string
  /** Where it started, such as "shop", or "Local" in the home folder, with "(2)" for another one, until the person names it. */
  readonly name: string
  readonly screen: Screen
}

/** Why the last terminal did not open, or broke off. */
export interface TerminalFailure {
  readonly error: CommandError
  readonly hasOpened: boolean
}

export interface TerminalsState {
  readonly isShown: boolean
  readonly list: readonly OpenTerminal[]
  /** The ids of all, the one used last first. */
  readonly byUse: readonly string[]
  /** The one on screen. */
  readonly currentId?: string
  /** The apps that said in a terminal that they have Strander. */
  readonly added: readonly KnownApp[]
  readonly failure?: TerminalFailure
}

/**
 * The terminals of the window and whether they are shown. They stand above every view, so that a program goes on while
 * they are hidden. Only what a person does opens one: nothing that is read, and no launch.
 */
export interface Terminals {
  readonly state: () => TerminalsState
  readonly subscribe: (listener: () => void) => () => void
  /** Shows them and gives the one on screen the focus. The first time, one is opened. */
  readonly show: () => void
  /** Shows one of them, unless it is closed by now. */
  readonly goTo: (id: string) => void
  /** Hides them, and gives the focus back to what had it before. */
  readonly hide: () => void
  readonly hasFocus: () => boolean
  /** Opens another one. */
  readonly open: () => void
  /** Opens one in the home folder that adds Strander to an app, whose name the person knows. */
  readonly addTo: (app: KnownApp, name: string) => void
  /** Says which codebase the next ones start in. Without one it is the home folder. */
  readonly startIn: (start?: Start) => void
  readonly select: (id: string) => void
  readonly rename: (id: string, name: string) => void
  /** Puts one before another, or at the end when that is null. What runs in them is not told. */
  readonly move: (id: string, beforeId: string | null) => void
  /** Ends one with everything that runs in it. The last one takes the panel with it. */
  readonly close: (id: string) => void
}

/** The codebase that a terminal starts in, and its name. */
export interface Start {
  readonly codebase: CodebaseOfProject
  readonly name: string
}
