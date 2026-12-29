import type { KeptPlaces } from '@app/places'
import type { Shown } from '@ipc/types/shown'
import type { Workspace } from '@ipc/types/workspace'
import type { CodeFiles } from '@records/codebase'
import type { Writings } from '@records/item'
import type { Terminals } from '@records/terminal'
import type { TicketWritings } from '@records/tracker'

/** What is typed in the window, which outlives every view of it. */
export interface Typed {
  readonly writings: Writings
  readonly codeFiles: CodeFiles
  readonly ticketWritings: TicketWritings
}

export interface FrameProps extends Typed {
  readonly workspace: Workspace
  /** All of them. */
  readonly workspaces: readonly Workspace[]
  /** What was open in each of them. */
  readonly kept: KeptPlaces
  /** The item of the workspace itself that the person came for. */
  readonly firstId?: string
  readonly terminals: Terminals
  /** What the person pressed a notification about, until `onShown`. */
  readonly shown?: Shown
  readonly onShown: () => void
  /** Goes to another workspace, and there to an item of the workspace itself. */
  readonly onWorkspace: (id: string, itemId?: string) => void
}
