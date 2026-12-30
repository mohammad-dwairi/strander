import { type FC, useState } from 'react'

import { Frame } from '@app/frame'
import { Entry } from '@app/opening'
import { type Arrival, createKeptPlaces, keepLastWorkspace, lastWorkspace, onlyWorkspace } from '@app/places'
import { ApprovalDialog } from '@features/agents'
import { useWatchAgents } from '@records/agent'
import { useNoteWindow } from '@records/window'
import { useWorkspaces } from '@records/workspace'
import type { KeptOfWindow } from './use-kept-of-window'
import { beginWindow } from './window-start'

/** The workspace that is open, and what the person went there for. */
interface OpenWorkspace {
  readonly id?: string
  readonly first?: Arrival
}

/**
 * The window: Home, until the person goes to a workspace from there. One that was opened for a workspace has that one alone,
 * and one that comes back at a launch has what was on its screen.
 */
export const Window: FC<KeptOfWindow> = ({
  writings,
  codeFiles,
  ticketWritings,
  terminals,
  shown,
  onShown,
  onUpdate
}) => {
  useWatchAgents()
  const workspaces = useWorkspaces()
  const [comesBack] = useState(beginWindow)
  const [open, setOpen] = useState<OpenWorkspace>(() => ({
    id: comesBack ? lastWorkspace() : undefined
  }))
  const [onlyId] = useState(onlyWorkspace)
  // Above all of them, so that what is open in each is there when the person comes back.
  const [places] = useState(() => createKeptPlaces(comesBack))
  const { data } = workspaces
  // One that was open last can be gone.
  const workspace = data?.find(({ id }) => id === open.id) ?? data?.find(({ isPersonal }) => isPersonal)
  const isAlone = workspace !== undefined && !workspace.isPersonal && workspace.id === onlyId
  useNoteWindow(workspace && (isAlone ? workspace.id : null))

  const frame = workspace ? (
    <Frame
      key={workspace.id}
      workspace={workspace}
      workspaces={data ?? []}
      kept={places}
      isAlone={isAlone}
      first={open.id === workspace.id ? open.first : undefined}
      writings={writings}
      codeFiles={codeFiles}
      ticketWritings={ticketWritings}
      terminals={terminals}
      shown={shown}
      onShown={onShown}
      onUpdate={onUpdate}
      onWorkspace={(id, first) => {
        if (id === workspace.id) {
          return
        }
        writings.end()
        codeFiles.saveAll()
        ticketWritings.saveAll()
        keepLastWorkspace(id)
        setOpen({ id, first })
      }}
    />
  ) : (
    <Entry
      error={workspaces.error}
      writings={writings}
      codeFiles={codeFiles}
      ticketWritings={ticketWritings}
      onRetry={() => void workspaces.refetch()}
    />
  )
  return (
    <>
      {frame}
      <ApprovalDialog />
    </>
  )
}
