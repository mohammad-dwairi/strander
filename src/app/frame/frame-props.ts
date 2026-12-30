import type { Arrival, KeptPlaces } from '@app/places'
import type { Shown } from '@ipc/types/shown'
import type { Workspace } from '@ipc/types/workspace'
import type { CodeFiles } from '@records/codebase'
import type { Writings } from '@records/item'
import type { Terminals } from '@records/terminal'
import type { TicketWritings } from '@records/tracker'

/** What a frame can show of what the person asked for outside of its window. The rest stands above every frame. */
export type ShownInFrame = Exclude<Shown, { is: 'update' }>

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
  /** Whether the window is for this workspace alone, so that it does not lead to Home. */
  readonly isAlone: boolean
  /** What the person came for. */
  readonly first?: Arrival
  readonly terminals: Terminals
  /** What the person pressed a notification about, until `onShown`. */
  readonly shown?: ShownInFrame
  readonly onShown: () => void
  /** Opens what there is about a newer Strander. */
  readonly onUpdate: () => void
  /** Goes to another workspace in this window, where the person left it or to what they come for. */
  readonly onWorkspace: (id: string, first?: Arrival) => void
}
