import { type FC, useState } from 'react'
import { v7 as newId } from 'uuid'

import { Toggle } from '@components/controls'
import type { Project } from '@ipc/types/project'
import { useAiAccess } from '@records/ai-access'
import { useCreateProject, useProjects } from '@records/project'
import { useWorkspaceName, useWorkspaces } from '@records/workspace'
import { ColourChoice } from './colour-choice'
import { rarestOf } from './colours'
import { Form } from './form'
import styles from './new-project.module.css'
import { ProjectPicture } from './project-picture'

export interface NewProjectProps {
  readonly workspaceId: string
  readonly onCreated: (project: Project) => void
  readonly onClose: () => void
}

/** Asks for a new project, and draws it as it is told of. */
export const NewProject: FC<NewProjectProps> = ({ workspaceId, onCreated, onClose }) => {
  const [id] = useState(() => newId())
  const { data: projects = [] } = useProjects(workspaceId)
  const workspaceName = useWorkspaceName(workspaceId) ?? 'this workspace'
  const [colour, setColour] = useState(() => rarestOf(projects))
  const { data: access } = useAiAccess()
  const isInHome = useWorkspaces().data?.find(({ isPersonal }) => isPersonal)?.id === workspaceId
  /** What the person says about AI here, or nothing while it is as they have it for every new project. */
  const [chosen, setChosen] = useState<boolean>()
  const isOpenToAi = chosen ?? (access?.opensNew === true && !isInHome)
  const create = useCreateProject()
  const isTaken = projects.some((project) => project.colour === colour && project.id !== id)
  return (
    <Form
      title="New project"
      about="One thing that you work on, with its documents, canvases, trackers, and code."
      action="Create project"
      colour={colour}
      picture={(details) => <ProjectPicture {...details} colour={colour} />}
      isPending={create.isPending}
      error={create.error}
      onSubmit={(details) => create.mutate({ workspaceId, id, details, colour, isOpenToAi }, { onSuccess: onCreated })}
      onClose={onClose}
      more={
        <>
          <ColourChoice
            value={colour}
            onChange={setColour}
            help={
              isTaken
                ? `Another project in ${workspaceName} has it too.`
                : `No other project in ${workspaceName} has it yet.`
            }
          />
          <Toggle isOn={isOpenToAi} onChange={setChosen}>
            <span className={styles.ai}>AI can use this project</span>
          </Toggle>
        </>
      }
    />
  )
}
