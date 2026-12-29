import { useCallback, useState } from 'react'

import type { FolderTask } from '@app/contents'
import type { SearchKind } from '@features/search'
import type { Folder } from '@ipc/types/folder'
import type { projectKinds } from '@records/item'

export type OpenDialog =
  | 'rename-workspace'
  | 'new-workspace'
  | 'new-reminder'
  | 'new-project'
  | 'new-announcement'
  | 'project-settings'
  | `new-${(typeof projectKinds)[number]}`
  | 'rename-item'
  | 'delete-item'
  | 'link-codebase'
  | 'ai-access'
  | 'keymap'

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
  const [chosenId, setChosenId] = useState<string>()
  const [task, setTask] = useState<FolderTask>()
  /** The document that is presented, or the canvas with the page of it. */
  const [presented, setPresented] = useState<{ readonly id: string; readonly pageId?: string }>()
  const endPresenting = useCallback(() => setPresented(undefined), [])
  /** What is in another project and waits for the person to say that they want to go there. */
  const [asked, setAsked] = useState<Elsewhere>()
  /** The workspace that waits for the person to say in which window it opens, and the one that gets another name. */
  const [enteredId, setEnteredId] = useState<string>()
  const [renamedId, setRenamedId] = useState<string>()
  /** The document of which a copy for others is made. */
  const [copiedId, setCopiedId] = useState<string>()
  /** Where the page of an item was pressed with the right button. */
  const [menuAt, setMenuAt] = useState<{ x: number; y: number }>()
  /** What the person looks for while the window for it is open, and what they typed there last. */
  const [searchFor, setSearchFor] = useState<SearchKind>()
  const [sought, setSought] = useState('')
  const [isNewOpen, setNewOpen] = useState(false)
  const [isSettingsOpen, setSettingsOpen] = useState(false)
  return {
    dialog,
    setDialog,
    close: () => setDialog(undefined),
    newIn,
    setNewIn,
    chosenId,
    setChosenId,
    task,
    setTask,
    presented,
    setPresented,
    endPresenting,
    asked,
    setAsked,
    enteredId,
    setEnteredId,
    renamedId,
    setRenamedId,
    copiedId,
    setCopiedId,
    menuAt,
    setMenuAt,
    searchFor,
    setSearchFor,
    sought,
    setSought,
    isNewOpen,
    setNewOpen,
    isSettingsOpen,
    setSettingsOpen
  }
}
