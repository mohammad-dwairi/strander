import type { FC } from 'react'

import { NewAnnouncement } from '@features/announcements'
import { NewProject, ProjectSettings } from '@features/projects'
import { useFrameModel } from '../model/frame-model'

/** The dialogs of a project and of its home page. */
export const ProjectDialogs: FC = () => {
  const { state, ways } = useFrameModel()
  const { workspace, records, writings, codeFiles, ticketWritings } = state
  const { dialog, close } = state.asks
  const { project, here } = records
  switch (dialog) {
    case 'new-project':
      return (
        <NewProject
          workspaceId={workspace.id}
          onCreated={({ id }) => {
            ways.goTo(id)
            close()
          }}
          onClose={close}
        />
      )
    case 'new-announcement':
      return (
        <NewAnnouncement
          place={here}
          page={`the home page of ${project?.details.name ?? workspace.name}`}
          onPosted={() => {
            ways.goHome()
            close()
          }}
          onClose={close}
        />
      )
    case 'project-settings':
      return (
        project && (
          <ProjectSettings
            project={project}
            onDeleted={() => {
              writings.drop(project.id)
              codeFiles.drop(project.id)
              ticketWritings.drop(project.id)
              ways.closeProject(project.id)
              close()
            }}
            onClose={close}
          />
        )
      )
    default:
      return null
  }
}
