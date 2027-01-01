import { type ReactNode, useState } from 'react'

import { StripeSwitch } from '@app/shell'
import type { Tab } from '@app/tabs'
import { Icon } from '@components/controls'
import { ActivityPanel, ChangePage } from '@features/activity'
import { AgentsPanel, AgentWorkProvider, AskedLabel, useAskedNow } from '@features/agents'
import type { Activity } from '@ipc/types/activity'
import type { ActivityOfPlace } from '@ipc/types/activity-of-place'
import type { Agent } from '@ipc/types/agent'
import type { Claim } from '@ipc/types/claim'
import type { OpenNow } from '@ipc/types/open-now'
import type { Project } from '@ipc/types/project'
import { changeTabAt, changeTabId, titleOf, useActivity, useActivityOfDay } from '@records/activity'
import { stateOf, useAgents, useNoteOpen } from '@records/agent'
import { pullRequestTabId } from '@records/pull-request'
import { questionTabId } from '@records/question'
import { type Terminals, useTerminals } from '@records/terminal'
import { trackerTabId } from '@records/tracker'
import styles from './agent-space.module.css'

const NOBODY: readonly Agent[] = []

const UNCLAIMED: readonly Claim[] = []

const NOTHING: readonly Activity[] = []

/** The id of the tab of what something was done in, or nothing for what is on a home page. */
const tabIdOf = (place: ActivityOfPlace) => {
  switch (place.in) {
    case 'item':
      return place.id
    case 'ticket':
      return trackerTabId({ trackerId: place.trackerId, ticketId: place.id })
    case 'tracker':
      return trackerTabId({ trackerId: place.id })
    case 'pull-request':
      return pullRequestTabId(place)
    case 'question':
      return questionTabId(place.id)
    default:
      return undefined
  }
}

export interface AgentSpaceProps {
  readonly workspaceId: string
  readonly projectId?: string
  readonly projects?: readonly Project[]
  readonly now: Date
  /** What the person has open, for the apps that ask. */
  readonly open: Pick<OpenNow, 'recordId' | 'codebaseId' | 'file' | 'pullRequest'>
  /** The id of the tab on screen. */
  readonly tabId?: string
  /** The day whose activity the person looks at, or nothing for what was done last. */
  readonly day?: string
  readonly onAllDays: () => void
  readonly isShown: boolean
  readonly onShow: (isShown: boolean) => void
  /** Whether the panel of the apps is in sight, which takes turns with the others at the right. */
  readonly areAppsShown: boolean
  readonly onShowApps: (areShown: boolean) => void
  readonly terminals: Terminals
  /** Opens what the person allowed. */
  readonly onAccess: () => void
  /** Opens the tab with that id, or without one the home page. */
  readonly onOpen: (id?: string, projectId?: string) => void
}

/** What each part of the window shows of what was done here, and of the apps that do something now. */
export const useAgentSpace = ({
  workspaceId,
  projectId,
  projects,
  now,
  open,
  tabId,
  day,
  onAllDays,
  isShown,
  onShow,
  areAppsShown,
  onShowApps,
  terminals,
  onAccess,
  onOpen
}: AgentSpaceProps) => {
  const state = useAgents()
  const { added } = useTerminals(terminals)
  const { data: activity = NOTHING } = useActivity(workspaceId, projectId ?? null)
  const { data: ofDay = NOTHING } = useActivityOfDay(workspaceId, day)
  /** The changes that were opened, whose tabs stay also when no list on screen has them any more. */
  const [opened, setOpened] = useState(NOTHING)
  const agents = state?.agents ?? NOBODY
  const askedNow = useAskedNow(agents)
  const states = agents.map((agent) => stateOf(agent, now))
  const asking = states.filter((state) => state === 'asking').length
  useNoteOpen({ workspaceId, projectId: projectId ?? null, ...open })
  const changeOf = (id?: string) => {
    const change = changeTabAt(id)
    return [...activity, ...ofDay, ...opened].find((one) => one.id === change)
  }

  const openPlace = ({ place, projectId }: Pick<Activity, 'place' | 'projectId'>) =>
    onOpen(tabIdOf(place), projectId ?? undefined)

  return {
    /** Whether an app waits in front of the window for the person to decide. */
    isCovered: (state?.waiting.length ?? 0) > 0,

    /** Lets the views in the window show what the apps do to their records. */
    around: (children: ReactNode) => (
      <AgentWorkProvider
        workspaceId={workspaceId}
        now={now}
        agents={agents}
        activity={activity}
        claims={state?.claims ?? UNCLAIMED}
      >
        {children}
      </AgentWorkProvider>
    ),

    /** The switches of the two panels, for the strip at the right. */
    buttons: (
      <>
        <StripeSwitch name="Activity" icon="clock" isOn={isShown} onPress={() => onShow(!isShown)} />
        <span className={styles.apps}>
          <StripeSwitch
            name="AI apps"
            icon="agent"
            isOn={areAppsShown}
            onPress={() => onShowApps(!areAppsShown)}
            waiting={asking}
            news={states.includes('working') ? 'at work' : undefined}
          />
          {askedNow && !areAppsShown && <AskedLabel app={askedNow} onPress={() => onShowApps(true)} />}
        </span>
      </>
    ),

    /** The apps, what they ask and how to connect one. */
    apps: areAppsShown && (
      <AgentsPanel
        workspaceId={workspaceId}
        projectId={projectId}
        now={now}
        onOpen={openPlace}
        added={added}
        onAdd={terminals.addTo}
        onAccess={onAccess}
        onHide={() => onShowApps(false)}
      />
    ),

    panel: isShown && (
      <ActivityPanel
        // Its neighbours have the id of the project as their key too.
        key={`activity ${projectId}`}
        workspaceId={workspaceId}
        projectId={projectId}
        day={day}
        projects={projects}
        now={now}
        openId={changeTabAt(tabId)}
        onAllDays={onAllDays}
        onOpen={openPlace}
        onShowChange={(change) => {
          setOpened((others) => [change, ...others.filter(({ id }) => id !== change.id)])
          onOpen(changeTabId(change.id), change.projectId ?? undefined)
        }}
        onHide={() => onShow(false)}
      />
    ),

    /** The tab with that id, or nothing for a tab of anything else, or of a change that is not listed any more. */
    tab: (id: string): Tab | undefined => {
      const change = changeOf(id)
      return (
        change && {
          id,
          icon: <Icon name="diff" />,
          title: titleOf(change.place),
          part: ', changes'
        }
      )
    },

    /** What the window shows of the tab with that id. Nothing of it is there for a tab of anything else. */
    viewOf: (id?: string) => {
      const shown = changeOf(id)
      return {
        /** Whether a change has the page. */
        isOpen: shown !== undefined,
        way: shown && [titleOf(shown.place)],
        page: shown && (
          <ChangePage
            key={shown.id}
            workspaceId={workspaceId}
            activity={shown}
            now={now}
            onOpen={() => openPlace(shown)}
          />
        )
      }
    }
  }
}

export type AgentSpace = ReturnType<typeof useAgentSpace>
