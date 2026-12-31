import { type FC, useState } from 'react'

import { recentFirst, recentProjects } from '@app/places'
import { Home, nothingCaptured } from '@features/home'
import { trackerTabId } from '@records/tracker'
import { useFrameModel } from '../../model'
import type { PageSideProps } from '../page-side'
import { usePageSide } from '../use-page-side'
import { OpenProjectHome } from './open-project-home'

/** The home page of the open project, or Home of the workspace, where a side of the page shows nothing else. */
export const OpenHome: FC<PageSideProps> = ({ side }) => {
  const { state, onScreen, ways } = useFrameModel()
  const { workspace, workspaces, asks, records, now, shown, onShown, tasks, panels, isArranging, setArranging } = state
  const { project, projects, own, byRecent } = records
  const { isHome } = usePageSide(side).shown
  /** What is typed on Home and not kept yet. It is kept here, so that a key draws Home alone and not the whole window. */
  const [captured, setCaptured] = useState(nothingCaptured)
  if (project && isHome) {
    return <OpenProjectHome key={project.id} project={project} />
  }
  if (!onScreen.sides.isOwnHome) {
    return null
  }
  return (
    <Home
      workspace={workspace}
      others={workspaces.filter(({ isPersonal }) => !isPersonal)}
      toOthers={{
        onEnter: ways.goToWorkspace,
        onEnterNewWindow: ways.enterNewWindow,
        onSettings: ways.openWorkspaceSettings,
        onCreate: () => asks.setDialog('new-workspace')
      }}
      now={now}
      projects={projects.data && byRecent}
      items={own.data}
      captured={captured}
      onCapture={setCaptured}
      sought={shown?.is === 'reminders' ? shown : undefined}
      onFound={onShown}
      onOpen={ways.openRecent}
      onOpenPin={ways.openPin}
      onOpenProject={ways.goTo}
      onOpenProjectWindow={(projectId) => tasks.openWindow({ projectId })}
      onCreateProject={() => ways.create('project')}
      onWrite={() => ways.create('document')}
      onPinNote={() => asks.setDialog('new-pinned-note')}
      onShowAllProjects={() => ways.showAll('project')}
      onShowAgents={() => panels.showApps(true)}
      day={panels.activityDay}
      onDay={panels.showDay}
      onOpenTicket={({ projectId, trackerId, id }) =>
        ways.openElsewhere(trackerTabId({ trackerId, ticketId: id }), projectId)
      }
      recentFirst={(workspaceId, projects) => recentFirst(projects, recentProjects(workspaceId))}
      isArranging={isArranging}
      onArrange={setArranging}
    />
  )
}
