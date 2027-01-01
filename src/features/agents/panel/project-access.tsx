import type { FC } from 'react'

import { Banner, Toggle } from '@components/controls'
import { isOpenToAi, useAiAccess, useOpenToAi } from '@records/ai-access'
import { useProjects } from '@records/project'
import { errorWords } from '@records/words'
import styles from './panel.module.css'

interface ProjectAccessProps {
  readonly workspaceId: string
  readonly projectId: string
}

/** Whether AI can use the project on screen, whichever app it is. */
export const ProjectAccess: FC<ProjectAccessProps> = ({ workspaceId, projectId }) => {
  const { data: access } = useAiAccess()
  const { data: projects } = useProjects(workspaceId)
  const open = useOpenToAi()
  const project = projects?.find(({ id }) => id === projectId)
  if (!access || !project) {
    return null
  }
  return (
    <>
      {open.error && <Banner>{errorWords(open.error)}</Banner>}
      <Toggle
        isOn={isOpenToAi(access, workspaceId, projectId)}
        onChange={(isOpen) => open.mutate({ places: [{ workspaceId, projectId }], isOpen })}
      >
        <span className={styles.project}>AI can use {project.details.name}</span>
      </Toggle>
    </>
  )
}
