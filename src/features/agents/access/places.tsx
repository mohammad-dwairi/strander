import { type FC, useState } from 'react'

import { Banner, CheckRow, FindField } from '@components/controls'
import { useAiAccess, useOpenNewToAi, useOpenToAi } from '@records/ai-access'
import { useProjectsOfAll } from '@records/project'
import { errorWords } from '@records/words'
import { useWorkspaces } from '@records/workspace'
import styles from './access.module.css'
import { PlacesOfWorkspace } from './places-of-workspace'

/** From how many projects on they are found by typing. */
const MANY = 12

export interface PlacesProps {
  /** The project on screen. */
  readonly projectId?: string
}

/** Every project, and what belongs to none, with whether AI can use it. */
export const Places: FC<PlacesProps> = ({ projectId }) => {
  const { data: access, error } = useAiAccess()
  const { data: workspaces = [] } = useWorkspaces()
  const projects = useProjectsOfAll(workspaces)
  const open = useOpenToAi()
  const openNew = useOpenNewToAi()
  const [sought, setSought] = useState('')
  const words = sought.trim().toLowerCase()
  const problem = errorWords(error ?? open.error ?? openNew.error)
  return (
    <section aria-label="Projects open to AI" className={styles.places}>
      <p>AI can read and change the projects you tick, and no others.</p>
      {problem && <Banner>{problem}</Banner>}
      {access && (
        <>
          {access.places.filter(({ projectId }) => projectId !== null).length > MANY && (
            <div className={styles.find}>
              <FindField label="Find a project" value={sought} onChange={setSought} />
            </div>
          )}
          {!words && (
            <CheckRow isSelected={access.opensNew} onChange={(isOpen) => openNew.mutate({ isOpen })}>
              <span className={styles.strong}>Projects you create later</span>
            </CheckRow>
          )}
          {workspaces.map((workspace, at) => (
            <PlacesOfWorkspace
              key={workspace.id}
              workspace={workspace}
              projects={projects[at] ?? []}
              access={access}
              words={words}
              openId={projectId}
              onOpen={(places, isOpen) => open.mutate({ places, isOpen })}
            />
          ))}
        </>
      )}
    </section>
  )
}
