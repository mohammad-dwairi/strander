import { useCallback, useState } from 'react'

import type { FolderTask } from '@app/contents'
import type { SearchKind } from '@features/search'
import type { Folder } from '@ipc/types/folder'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { TourCode } from '@ipc/types/tour-code'

export type OpenDialog =
  | 'workspace-settings'
  | 'new-workspace'
  | 'new-reminder'
  | 'new-project'
  | 'new-pinned-note'
  | 'project-settings'
  | 'new-document'
  | 'new-canvas'
  | 'new-tour'
  | 'rename-item'
  | 'delete-item'
  | 'link-codebase'
  | 'ai-access'
  | 'keymap'

/** What came of adding lines to a tour. */
export interface AddedStep {
  readonly tour: Pick<ItemSummary, 'id' | 'title'>
  /** The number of the new step, or nothing where it could not be added. */
  readonly step?: number
  readonly problem?: string
}

/** Something in a project, or the home page of that. */
export interface Elsewhere {
  readonly id?: string
  /** Nothing for the workspace itself. */
  readonly projectId?: string
}

export type Asks = ReturnType<typeof useAsks>

/** What stands in front of the page: a dialog, a menu, the search, a presentation or a copy for others. */
export const useAsks = () => {
  const [dialog, setDialog] = useState<OpenDialog>()
  /** The folder that a new item goes into, and the item that is to be renamed or deleted. */
  const [newIn, setNewIn] = useState<Folder>()
  /** The lines that a new tour begins with. */
  const [tourOf, setTourOf] = useState<TourCode>()
  const [added, setAdded] = useState<AddedStep>()
  const [chosenId, setChosenId] = useState<string>()
  const [task, setTask] = useState<FolderTask>()
  /** The document or the tour that is presented, or the canvas with the page of it. */
  const [presented, setPresented] = useState<{ readonly id: string; readonly pageId?: string }>()
  const endPresenting = useCallback(() => setPresented(undefined), [])
  /** What is in another project and waits for the person to say that they want to go there. */
  const [asked, setAsked] = useState<Elsewhere>()
  /** The workspace that gets another name. */
  const [settingsOf, setSettingsOf] = useState<string>()
  /** The document of which a copy for others is made. */
  const [copiedId, setCopiedId] = useState<string>()
  /** Where the page of an item was pressed with the right button. */
  const [menuAt, setMenuAt] = useState<{ x: number; y: number }>()
  /** What the person looks for while the window for it is open. */
  const [searchFor, setSearchFor] = useState<SearchKind>()
  const [isNewOpen, setNewOpen] = useState(false)
  const [isSettingsOpen, setSettingsOpen] = useState(false)
  return {
    dialog,
    setDialog,
    close: () => setDialog(undefined),
    newIn,
    setNewIn,
    tourOf,
    setTourOf,
    added,
    setAdded,
    chosenId,
    setChosenId,
    task,
    setTask,
    presented,
    setPresented,
    endPresenting,
    asked,
    setAsked,
    settingsOf,
    setSettingsOf,
    copiedId,
    setCopiedId,
    menuAt,
    setMenuAt,
    searchFor,
    setSearchFor,
    isNewOpen,
    setNewOpen,
    isSettingsOpen,
    setSettingsOpen
  }
}
