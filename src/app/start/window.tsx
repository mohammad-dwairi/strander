import { type FC, useCallback, useEffect, useState } from 'react'

import { Frame } from '@app/frame'
import { type Arrival, createKeptPlaces, keepLastWorkspace, lastWorkspace, onlyWorkspace } from '@app/places'
import { ApprovalDialog } from '@features/agents'
import type { Shown } from '@ipc/types/shown'
import { useWatchAgents } from '@records/agent'
import { useCreateCodeFiles } from '@records/codebase'
import { useCreateWritings } from '@records/item'
import { createTerminals } from '@records/terminal'
import { useCreateTicketWritings } from '@records/tracker'
import { useNoteWindow } from '@records/window'
import { useWorkspaces } from '@records/workspace'
import { ClosingWindow } from './closing-window'
import { Entry } from './entry'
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
export const Window: FC = () => {
  useWatchAgents()
  const workspaces = useWorkspaces()
  const [comesBack] = useState(beginWindow)
  const [open, setOpen] = useState<OpenWorkspace>(() => ({
    id: comesBack ? lastWorkspace() : undefined
  }))
  const [onlyId] = useState(onlyWorkspace)
  // Above all of them, because what could not be saved in one workspace stays when the person goes to another.
  const writings = useCreateWritings()
  const codeFiles = useCreateCodeFiles()
  const ticketWritings = useCreateTicketWritings()
  // Above them too: a program goes on while the person is in another project or workspace.
  const [terminals] = useState(createTerminals)
  // And so does what is open in each, for when the person comes back.
  const [places] = useState(() => createKeptPlaces(comesBack))
  /** What a notification leads to, until it is in sight. */
  const [shown, setShown] = useState<Shown>()
  const endShown = useCallback(() => setShown(undefined), [])
  const { data } = workspaces
  // One that was open last can be gone.
  const workspace = data?.find(({ id }) => id === open.id) ?? data?.find(({ isPersonal }) => isPersonal)
  const isAlone = workspace !== undefined && !workspace.isPersonal && workspace.id === onlyId
  useNoteWindow(workspace && (isAlone ? workspace.id : null))

  // The app can quit without a word to the page, so what is typed is saved when the person turns to something else.
  useEffect(() => {
    const saveAll = () => {
      writings.saveAll()
      codeFiles.saveAll()
      ticketWritings.saveAll()
    }
    window.addEventListener('blur', saveAll)
    window.addEventListener('pagehide', saveAll)
    return () => {
      window.removeEventListener('blur', saveAll)
      window.removeEventListener('pagehide', saveAll)
    }
  }, [writings, codeFiles, ticketWritings])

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
      onShown={endShown}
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
      <ClosingWindow
        writings={writings}
        codeFiles={codeFiles}
        ticketWritings={ticketWritings}
        terminals={terminals}
        onShow={setShown}
      />
    </>
  )
}
