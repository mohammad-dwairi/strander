import { type FC, useState } from 'react'

import { Button } from '@components/controls'
import type { Project } from '@ipc/types/project'
import { useChangeProject } from '@records/project'
import { ColourChoice } from './colour-choice'
import { DeleteProject } from './delete-project'
import { Form } from './form'
import { InstructionsField } from './instructions-field'
import styles from './project-settings.module.css'

export interface ProjectSettingsProps {
  /** The project as it is now: a save is on its revision. */
  readonly project: Project
  readonly onDeleted: () => void
  readonly onClose: () => void
}

/** What is changed about a project itself, which is seldom: its name, its description, what AI is told, its colour, and that
 * it is there at all. */
export const ProjectSettings: FC<ProjectSettingsProps> = ({ project, onDeleted, onClose }) => {
  const change = useChangeProject()
  const [colour, setColour] = useState(project.colour)
  const [isDeleting, setDeleting] = useState(false)
  const { workspaceId, id, revision } = project
  return (
    <>
      <Form
        title="Project settings"
        action="Save"
        colour={colour}
        details={project.details}
        instructions={(value, onChange) => <InstructionsField value={value} onChange={onChange} />}
        isPending={change.isPending}
        error={change.error}
        onSubmit={(details) => change.mutate({ workspaceId, id, revision, details, colour }, { onSuccess: onClose })}
        onClose={onClose}
        more={
          <ColourChoice
            value={colour}
            onChange={setColour}
            help="Its strand and everything you press in it have this color."
          />
        }
        apart={
          <div className={styles.danger}>
            <p className={styles.what}>Deletes the project and everything in it. This can’t be undone.</p>
            <Button kind="danger" isDisabled={change.isPending} onPress={() => setDeleting(true)}>
              Delete project…
            </Button>
          </div>
        }
      />
      {/* Over the settings, so that "Cancel" leads back to what is typed there. */}
      {isDeleting && <DeleteProject project={project} onDeleted={onDeleted} onClose={() => setDeleting(false)} />}
    </>
  )
}
