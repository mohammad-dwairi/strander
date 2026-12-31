import type { FC } from 'react'

import { Icon } from '@components/controls'
import { StartCard, Starts } from '@components/nothing'
import type { ItemKind } from '@ipc/types/item-kind'
import { KindIcon } from '@records/item'
import { TrackerIcon } from '@records/tracker'

export interface BeginningsProps {
  readonly onCreate: (kind: ItemKind) => void
  readonly onNewTracker: () => void
  readonly onLinkCodebase: () => void
  readonly onShowApps: () => void
}

/** What a person can begin a project with, one press each. */
export const Beginnings: FC<BeginningsProps> = ({ onCreate, onNewTracker, onLinkCodebase, onShowApps }) => (
  <Starts isDense>
    <StartCard
      picture="document"
      icon={<KindIcon kind="document" />}
      name="Document"
      onPress={() => onCreate('document')}
    >
      Write, or start from a template.
    </StartCard>
    <StartCard picture="canvas" icon={<KindIcon kind="canvas" />} name="Canvas" onPress={() => onCreate('canvas')}>
      Cards, shapes, and lines.
    </StartCard>
    <StartCard picture="tracker" icon={<TrackerIcon />} name="Tracker" onPress={onNewTracker}>
      Tickets on a board.
    </StartCard>
    <StartCard picture="code" icon={<Icon name="code" />} name="Codebase" onPress={onLinkCodebase}>
      A folder of this Mac.
    </StartCard>
    <StartCard icon={<Icon name="agent" />} name="Connect an AI app" onPress={onShowApps}>
      Claude Code or Codex reads and writes here with you.
    </StartCard>
  </Starts>
)
