import type { FC } from 'react'

import { Button, Menu } from '@components/controls'
import type { AppsOfLinkedFile } from '@ipc/types/apps-of-linked-file'
import type { CommandError } from '@ipc/types/command-error'
import type { LinkedFilePlace } from '@ipc/types/linked-file-place'
import { FileIcon, nameOf } from '@records/codebase'
import { useAppsOfLinkedFile } from '@records/linked-folder'
import { AppItems } from './app-items'
import styles from './other-page.module.css'
import { notShownWords } from './other-words'

interface OtherPageProps extends LinkedFilePlace {
  /** Why it could not be read as text. */
  readonly error?: CommandError
  /** Opens it in the app with that identifier. */
  readonly onOpen: (app: string) => void
}

const whereWords = ({ app, apps }: AppsOfLinkedFile) => {
  if (app) {
    return ' This one opens in its own app.'
  }
  return apps.length > 0 ? ' This one opens in another app.' : ' No app on your Mac opens this one.'
}

/** A file that Strander does not show, and the way to the app that does. */
export const OtherPage: FC<OtherPageProps> = ({ folder, path, error, onOpen }) => {
  const { data: found } = useAppsOfLinkedFile({ folder, path })
  const name = nameOf(path)
  const { app, apps = [] } = found ?? {}
  return (
    <article aria-label={name} className={styles.page}>
      <FileIcon name={name} size={56} />
      <h2 className={styles.name}>{name}</h2>
      <p className={styles.words}>
        {notShownWords(name, error)}
        {found && whereWords(found)}
      </p>
      <div className={styles.buttons}>
        {app && (
          <Button kind="primary" icon="open" onPress={() => onOpen(app.id)}>
            {`Open in ${app.name}`}
          </Button>
        )}
        {apps.length > 0 && (
          <Menu label="Open with" trigger={<Button>Open with</Button>}>
            <AppItems apps={apps} onOpen={onOpen} />
          </Menu>
        )}
      </div>
    </article>
  )
}
