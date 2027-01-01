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
  readonly isQuestions: boolean
  readonly isVersions: boolean
  readonly isInstructions: boolean
  readonly isApps: boolean
  readonly isTerminal: boolean
  readonly isGit: boolean
}

const noPanels: Panels = {
  isDetails: false,
  isActivity: false,
  isQuestions: false,
  isVersions: false,
  isInstructions: false,
  isApps: false,
  isTerminal: false,
  isGit: false
}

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
  // The questions take turns with both in a project, and nothing else has any.
  const [areQuestionsOn, setQuestionsOn] = usePanelShown('questions', false)
  const areQuestionsShown = areQuestionsOn && hasProject
  // So do the versions, which only a document has.
  const [areVersionsShown, setVersionsShown] = usePanelShown('versions', false)
  // So do the instructions for AI, which only a project has.
  const [areInstructionsOn, setInstructionsOn] = usePanelShown('instructions', false)
  const areInstructionsShown = areInstructionsOn && hasProject
  // The apps take turns with all of them, everywhere.
  const [areAppsShown, showApps] = usePanelShown('apps', false)
  const sizes = {
    contents: usePanelWidth('contents', 258),
    details: usePanelWidth('details', 290),
    ticket: usePanelWidth('ticket', 360),
    activity: usePanelWidth('activity', 320),
    questions: usePanelWidth('questions', 290),
    versions: usePanelWidth('versions', 290),
    instructions: usePanelWidth('instructions', 320),
    apps: usePanelWidth('apps', 290),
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
  /** Hides what only a project has. Without one it stays as it was. */
  const hideOfProject = () => {
    if (hasProject) {
      setQuestionsOn(false)
      setInstructionsOn(false)
    }
  }
  const showActivity = (isOfHome: boolean, isShown: boolean) => {
    if (isOfHome) {
      setActivityDay(undefined)
    }
    if (isShown) {
      showApps(false)
      setVersionsShown(false)
      hideOfProject()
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
    setDetailsShown,
    /** What is at the right: the apps before the instructions and the questions, then the versions, Activity and the details. Home has no details. */
    atRight: ({
      isOfHome = false,
      hasVersions = false
    }: {
      readonly isOfHome?: boolean
      readonly hasVersions?: boolean
    }) => {
      if (areAppsShown) {
        return 'apps'
      }
      if (areInstructionsShown) {
        return 'instructions'
      }
      if (areQuestionsShown) {
        return 'questions'
      }
      if (areVersionsShown && hasVersions) {
        return 'versions'
      }
      if (isOfHome ? isActivityShown : isWorkShown) {
        return 'activity'
      }
      return isDetailsShown ? 'details' : undefined
    },
    /** Shows or hides Activity: that of Home, or the one that takes turns with the details. */
    showActivity,
    /** Shows or hides the questions, which take the place of the others. */
    showQuestions: (areShown: boolean) => {
      setQuestionsOn(areShown)
      setInstructionsOn(false)
      showApps(false)
    },
    /** Shows or hides the instructions for AI, which take the place of the others. */
    showInstructions: (areShown: boolean) => {
      setInstructionsOn(areShown)
      showApps(false)
    },
    /** Shows or hides the versions of a document, which take the place of the others. */
    showVersions: (areShown: boolean) => {
      setVersionsShown(areShown)
      hideOfProject()
      showApps(false)
    },
    showApps,
    activityDay,
    /** Shows what was done on one day, or without one what was done last. */
    showDay: (day?: string) => {
      showApps(false)
      setActivityShown(true)
      setActivityDay(day)
    },
    /** Shows or hides the details, which take the place of Activity. */
    showDetails: (isShown: boolean) => {
      setDetailsShown(isShown)
      setWorkShown(false)
      hideOfProject()
      setVersionsShown(false)
      showApps(false)
    },
    /** Hides every panel, or shows the ones again that were there before. */
    switchAll: (at: {
      readonly isOwnHome: boolean
      readonly hasDetails: boolean
      readonly areDetailsShown: boolean
      readonly isActivityThere: boolean
      readonly areVersionsThere: boolean
    }) => {
      const now: Panels = {
        left,
        isDetails: at.areDetailsShown,
        isActivity: at.isActivityThere,
        isQuestions: areQuestionsShown,
        isVersions: at.areVersionsThere,
        isInstructions: areInstructionsShown,
        isApps: areAppsShown,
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
      setVersionsShown(next.isVersions)
      if (hasProject) {
        setQuestionsOn(next.isQuestions)
        setInstructionsOn(next.isInstructions)
      }
      showApps(next.isApps)
      if (next.isTerminal) {
        terminals.show()
      } else {
        terminals.hide()
      }
      setGitOpen(next.isGit)
    }
  }
}
