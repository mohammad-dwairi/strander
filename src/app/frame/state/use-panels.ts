import { useState } from 'react'

import { usePanelHeight, usePanelShown, usePanelWidth, useShare } from '@app/panels'
import { type Terminals, useTerminals } from '@records/terminal'
import { type Left, useLeftPanel } from './use-left-panel'

export type FramePanels = ReturnType<typeof usePanels>

export interface PanelsOptions {
  readonly hasProject: boolean
  /** Whether Git is known in the codebase that is open. */
  readonly hasGit: boolean
  readonly terminals: Terminals
}

/** Which panels are shown around the page. */
interface Panels {
  readonly left?: Left
  readonly isDetails: boolean
  readonly isActivity: boolean
  readonly isTerminal: boolean
  readonly isGit: boolean
}

const noPanels: Panels = { isDetails: false, isActivity: false, isTerminal: false, isGit: false }

/** Which panels are there around the page, and how large the person made them. */
export const usePanels = ({ hasProject, hasGit, terminals }: PanelsOptions) => {
  const { left, showLeft, switchLeft } = useLeftPanel(hasProject, hasGit)
  const [isGitOpen, setGitOpen] = useState(false)
  /** The panels that were there before all of them were hidden. */
  const [hidden, setHidden] = useState<Panels>({ ...noPanels, left: 'contents' })
  // Beside the contents, a narrow window would leave little of the page.
  const [hasRoom] = useState(() => window.innerWidth >= 1180)
  const [isDetailsShown, setDetailsShown] = useState(hasRoom)
  const [isActivityShown, setActivityShown] = usePanelShown('activity', hasRoom)
  /** The day whose activity the page of the workspace shows alone. */
  const [activityDay, setActivityDay] = useState<string>()
  // Everywhere else Activity takes turns with the details, and is there once the person asks for it.
  const [isWorkShown, setWorkShown] = usePanelShown('work', false)
  const sizes = {
    contents: usePanelWidth('contents', 298),
    details: usePanelWidth('details', 264),
    ticket: usePanelWidth('ticket', 400),
    activity: usePanelWidth('activity', 320),
    terminal: usePanelHeight('terminal', 280),
    git: usePanelHeight('git', 348)
  }
  const share = useShare()
  const terminal = useTerminals(terminals)
  // They take turns at the bottom, and a key shows the terminal too.
  if (terminal.isShown && isGitOpen) {
    setGitOpen(false)
  }
  const isGitShown = isGitOpen && !terminal.isShown && hasGit
  const showActivity = (isOfHome: boolean, isShown: boolean) => {
    if (isOfHome) {
      setActivityDay(undefined)
    }
    ;(isOfHome ? setActivityShown : setWorkShown)(isShown)
  }
  return {
    left,
    showLeft,
    switchLeft,
    sizes,
    /** How the two sides part the page. */
    share,
    isTerminalShown: terminal.isShown,
    isGitShown,
    setGitOpen,
    showGit: () => {
      terminals.hide()
      setGitOpen(true)
    },
    switchGit: () => {
      if (!isGitShown) {
        terminals.hide()
      }
      setGitOpen(!isGitShown)
    },
    switchTerminal: () => (terminal.isShown ? terminals.hide() : terminals.show()),
    isDetailsShown,
    setDetailsShown,
    isActivityShown,
    isWorkShown,
    /** Shows or hides Activity: that of Home, or the one that takes turns with the details. */
    showActivity,
    activityDay,
    /** Shows what was done on one day, or without one what was done last. */
    showDay: (day?: string) => {
      setActivityShown(true)
      setActivityDay(day)
    },
    /** Shows or hides the details, which take the place of Activity. */
    showDetails: (isShown: boolean) => {
      setDetailsShown(isShown)
      setWorkShown(false)
    },
    /** Hides every panel, or shows the ones again that were there before. */
    switchAll: (at: {
      readonly isOwnHome: boolean
      readonly hasDetails: boolean
      readonly areDetailsShown: boolean
      readonly isActivityThere: boolean
    }) => {
      const now: Panels = {
        left,
        isDetails: at.areDetailsShown,
        isActivity: at.isActivityThere,
        isTerminal: terminal.isShown,
        isGit: isGitShown
      }
      const isAny = Object.values(now).some(Boolean)
      const next = isAny ? noPanels : hidden
      if (isAny) {
        setHidden(now)
      }
      showLeft(next.left)
      if (at.hasDetails) {
        setDetailsShown(next.isDetails)
      }
      showActivity(at.isOwnHome, next.isActivity)
      if (next.isTerminal) {
        terminals.show()
      } else {
        terminals.hide()
      }
      setGitOpen(next.isGit)
    }
  }
}
