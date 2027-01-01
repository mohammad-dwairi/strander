import type { FC } from 'react'

import { Button, Icon } from '@components/controls'
import type { Project } from '@ipc/types/project'
import { useAiAccess } from '@records/ai-access'
import styles from './instructions-note.module.css'

interface InstructionsNoteProps {
  readonly project: Project
  readonly onShow: () => void
}

/** Says that AI apps are told something here, so that the person does not forget it. No app gets it while the project is closed. */
export const InstructionsNote: FC<InstructionsNoteProps> = ({ project, onShow }) => {
  const { data: access } = useAiAccess()
  if (access?.places.find(({ projectId }) => projectId === project.id)?.isOpen === false) {
    return null
  }
  return (
    <div className={styles.instructions}>
      <Icon name="agent" />
      <span>AI apps get your instructions for this project.</span>
      <Button kind="quiet" onPress={onShow}>
        Show instructions
      </Button>
    </div>
  )
}
