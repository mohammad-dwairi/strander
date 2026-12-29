import type { FC } from 'react'

import { ProjectTabs } from '@app/tabs'
import { TitleBar, Toolbar, WorkspacePlace } from '@app/title-bar'
import { useIsReminderDue } from '@records/reminder'
import { useFrameModel } from '../model'

/** How many projects the title bar offers. All of them are on a page of their own. */
const RECENT = 6

/** The bar at the top: the open projects, the ways everywhere and what is set for the whole window. */
export const WindowTitle: FC = () => {
  const { state, onScreen, ways } = useFrameModel()
  const { workspace, isAlone, now, places, records, tasks, asks } = state
  const { project, openProjects, byRecent } = records
  const { isOwnHome } = onScreen.sides
  // On Home itself they are in sight.
  const isDue = useIsReminderDue(isAlone || workspace.isPersonal ? undefined : records.personalId, now)
  return (
    <TitleBar
      project={project}
      tabs={
        // The title bar names a project that is open alone, and Home has nothing to do with them.
        project &&
        openProjects.length > 1 && (
          <ProjectTabs
            projects={openProjects}
            openId={project.id}
            onGoTo={ways.goTo}
            onClose={ways.closeProject}
            onOpenWindow={(projectId) => tasks.openWindow({ projectId })}
            onMove={places.moveProject}
          />
        )
      }
    >
      <Toolbar
        project={project}
        open={openProjects}
        recent={byRecent.filter((other) => !openProjects.includes(other)).slice(0, RECENT)}
        onGoTo={ways.goTo}
        onBack={places.back && (() => ways.step(-1))}
        onForward={places.forward && (() => ways.step(1))}
        place={
          <WorkspacePlace
            workspace={workspace}
            isAlone={isAlone}
            isOnPage={isOwnHome}
            hasProject={project !== undefined}
            isDue={isDue}
            onHome={() => ways.goToHome()}
            onPage={ways.goToPage}
          />
        }
        workspace={workspace}
        isOnPage={isOwnHome}
        onArrangePage={() => state.setArranging(true)}
        onRenameWorkspace={() => ways.renameWorkspace(workspace.id)}
        onSearch={() => ways.search('all')}
        onCloseProject={() => project && ways.closeProject(project.id)}
        onOpenWindow={() => tasks.openWindow({})}
        onShowAll={() => ways.showAll('project')}
        onProjectSettings={() => asks.setDialog('project-settings')}
        onAccess={() => asks.setDialog('ai-access')}
        onKeymap={() => asks.setDialog('keymap')}
        isSettingsOpen={asks.isSettingsOpen}
        onSettingsOpen={asks.setSettingsOpen}
        agents={onScreen.agents.pill}
      />
    </TitleBar>
  )
}
