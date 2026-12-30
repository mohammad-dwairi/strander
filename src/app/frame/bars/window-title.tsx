import type { FC } from 'react'

import { TitleBar, Toolbar } from '@app/title-bar'
import { useIsReminderDue } from '@records/reminder'
import { useFrameModel } from '../model'

/** How many projects the title bar offers. All of them are on a page of their own. */
const RECENT = 6

/** The bar at the top: the ways everywhere, the open projects and what is set for the whole window. */
export const WindowTitle: FC = () => {
  const { state, onScreen, ways } = useFrameModel()
  const { workspace, isAlone, now, places, records, tasks, asks, onUpdate } = state
  const { project, openProjects, byRecent } = records
  const { isOwnHome } = onScreen.sides
  // On Home itself they are in sight.
  const isDue = useIsReminderDue(isAlone || workspace.isPersonal ? undefined : records.personalId, now)
  return (
    <TitleBar project={project}>
      <Toolbar
        workspace={workspace}
        isOnPage={isOwnHome}
        onPage={ways.goToPage}
        onHome={isAlone || workspace.isPersonal ? undefined : () => ways.goToHome()}
        isDue={isDue}
        project={project}
        open={openProjects}
        byUse={byRecent.map(({ id }) => id)}
        recent={byRecent.filter((other) => !openProjects.includes(other)).slice(0, RECENT)}
        onGoTo={ways.goTo}
        onClose={ways.closeProject}
        onOpenWindow={(projectId) => tasks.openWindow({ projectId })}
        onMove={places.moveProject}
        onBack={places.back && (() => ways.step(-1))}
        onForward={places.forward && (() => ways.step(1))}
        onArrangePage={() => state.setArranging(true)}
        onWorkspaceSettings={() => ways.openWorkspaceSettings(workspace.id)}
        onSearch={() => ways.search('all')}
        onShowAll={() => ways.showAll('project')}
        onProjectSettings={() => asks.setDialog('project-settings')}
        onAccess={() => asks.setDialog('ai-access')}
        onUpdate={onUpdate}
        onKeymap={() => asks.setDialog('keymap')}
        isSettingsOpen={asks.isSettingsOpen}
        onSettingsOpen={asks.setSettingsOpen}
      />
    </TitleBar>
  )
}
