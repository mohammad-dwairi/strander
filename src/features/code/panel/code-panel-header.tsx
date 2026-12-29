import type { FC } from 'react'

import { IconButton, Menu } from '@components/controls'
import type { CodePanelProps } from './code-panel'
import styles from './code-panel.module.css'
import { CodebaseMenu } from './codebase-menu'
import { NewCodeItems } from './new-code-items'
import { NONE } from './tree'

interface CodePanelHeaderProps extends Pick<
  CodePanelProps,
  | 'codebase'
  | 'codebases'
  | 'onCodebase'
  | 'onOpenWindow'
  | 'onLink'
  | 'onUnlink'
  | 'onCreate'
  | 'onFind'
  | 'openPath'
  | 'onOpenFolders'
  | 'onHide'
> {
  /** Brings the open file into sight. */
  readonly onShowOpen: () => void
}

/** Which codebase is open, and what can be done with its files. */
export const CodePanelHeader: FC<CodePanelHeaderProps> = ({
  codebase,
  codebases,
  onCodebase,
  onOpenWindow,
  onLink,
  onUnlink,
  onCreate,
  onFind,
  openPath,
  onOpenFolders,
  onShowOpen,
  onHide
}) => (
  <header className={styles.header}>
    {codebase ? (
      <CodebaseMenu
        codebase={codebase}
        codebases={codebases}
        onCodebase={onCodebase}
        onOpenWindow={onOpenWindow}
        onLink={onLink}
        onUnlink={onUnlink}
      />
    ) : (
      <h2 className={styles.title}>Code</h2>
    )}
    {codebase && (
      <>
        <Menu label="New" trigger={<IconButton icon="plus" label="New file or folder" />}>
          <NewCodeItems folder="" onCreate={onCreate} />
        </Menu>
        <IconButton icon="find" label="Find text in the code" keysOf="findInCode" onPress={onFind} />
        <IconButton icon="target" label="Show the open file" isDisabled={openPath === undefined} onPress={onShowOpen} />
        <IconButton icon="collapse" label="Collapse all" onPress={() => onOpenFolders(codebase.id, () => NONE)} />
      </>
    )}
    <IconButton icon="minus" label="Hide code" onPress={onHide} />
  </header>
)
