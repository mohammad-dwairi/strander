import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon, Menu, MenuItem, MenuLine } from '@components/controls'
import type { Codebase } from '@ipc/types/codebase'
import { codebaseName } from '@records/codebase'
import styles from './code-panel.module.css'

interface CodebaseMenuProps {
  /** The one that is open. */
  readonly codebase: Codebase
  readonly codebases?: readonly Codebase[]
  readonly onCodebase: (id: string) => void
  readonly onOpenWindow: (id: string) => void
  readonly onLink: () => void
  readonly onUnlink: (codebase: Codebase) => void
}

/** The name of the open codebase, which leads to the others of its project. */
export const CodebaseMenu: FC<CodebaseMenuProps> = ({
  codebase,
  codebases,
  onCodebase,
  onOpenWindow,
  onLink,
  onUnlink
}) => (
  <Menu
    label="Codebases"
    trigger={
      <Button className={styles.picker}>
        <span className={styles.name}>{codebaseName(codebase)}</span>
        <Icon name="chevron-down" />
      </Button>
    }
  >
    {codebases?.map((one) => (
      <MenuItem
        key={one.id}
        id={one.id}
        icon={<Icon name="code" />}
        name={codebaseName(one)}
        isCurrent={one === codebase}
        onAction={() => onCodebase(one.id)}
      />
    ))}
    <MenuLine />
    <MenuItem
      icon={<Icon name="open" />}
      name={`Open “${codebaseName(codebase)}” in new window`}
      onAction={() => onOpenWindow(codebase.id)}
    />
    <MenuItem icon={<Icon name="link" />} name="Link a codebase…" onAction={onLink} />
    <MenuItem
      icon={<Icon name="link-off" />}
      name={`Unlink “${codebaseName(codebase)}”…`}
      onAction={() => onUnlink(codebase)}
    />
  </Menu>
)
