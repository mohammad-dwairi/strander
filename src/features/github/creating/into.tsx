import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon } from '@components/controls'
import { FindMenu } from '@components/lists'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { useBranches } from '@records/git'
import { useGitHubPlace } from '@records/pull-request'
import styles from './new-pull-request.module.css'

interface IntoProps {
  readonly codebase: CodebaseOfProject
  readonly into: string
  readonly onChange: (into: string) => void
}

/** The branch that a pull request is merged into. */
export const Into: FC<IntoProps> = ({ codebase, into, onChange }) => {
  const { data: place } = useGitHubPlace(codebase)
  const { data: branches = [] } = useBranches(codebase)
  const start = `${place?.remote}/`
  const names = branches
    .filter(({ name, isRemote }) => isRemote && name.startsWith(start))
    .map(({ name }) => name.slice(start.length))
  return (
    <FindMenu
      label="Merge into"
      placement="bottom start"
      trigger={
        <Button aria-label={`Merge into ${into}`} className={styles.into}>
          <Icon name="branch" />
          <span>{into}</span>
          <Icon name="chevron-down" />
        </Button>
      }
      rows={[...new Set([into, ...names])].map((name) => ({
        id: name,
        name,
        icon: <Icon name="branch" />,
        isCurrent: name === into
      }))}
      onPick={onChange}
    />
  )
}
