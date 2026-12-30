import type { FC } from 'react'

import { Dialog } from '@components/controls'
import { useInstallUpdate, useUpdate } from '@records/update'
import { errorWords } from '@records/words'
import { AboutVersion } from './about-version'
import styles from './update-dialog.module.css'

export interface UpdateDialogProps {
  readonly isRestarting: boolean
  /** Why the restart failed. */
  readonly problem?: string
  readonly onRestart: () => void
  readonly onClose: () => void
}

/** Whether there is a newer Strander, how far it is, and the restart that leads to it. */
export const UpdateDialog: FC<UpdateDialogProps> = ({ isRestarting, problem, onRestart, onClose }) => {
  const { data, error, isFetching, refetch } = useUpdate()
  const install = useInstallUpdate()

  if (!data) {
    return (
      <Dialog
        title="Check for updates"
        leave="Close"
        action={error ? 'Try again' : undefined}
        isPending={isFetching}
        problem={error && !isFetching ? errorWords(error) : undefined}
        onSubmit={() => void refetch()}
        onClose={onClose}
      >
        {(!error || isFetching) && <p role="status">Looking for a newer version…</p>}
      </Dialog>
    )
  }

  const { current, found, stage } = data
  if (!found) {
    return (
      <Dialog title="Strander is up to date" leave="Close" onClose={onClose}>
        <p>Version {current} is the newest one.</p>
      </Dialog>
    )
  }
  if (stage.is === 'downloading') {
    return (
      <Dialog title={`Updating to Strander ${found.version}`} leave="Hide" onClose={onClose}>
        <div className={styles.progress}>
          <progress aria-label="Downloaded" max={100} value={stage.percent} className={styles.bar} />
          <span>{stage.percent < 100 ? `${stage.percent} %` : 'Installing…'}</span>
        </div>
        <p>You can go on working. Choose “Check for Updates…” again to see how far it is.</p>
      </Dialog>
    )
  }
  if (stage.is === 'installed') {
    return (
      <Dialog
        title={`Strander ${found.version} is installed`}
        action="Restart now"
        leave="Later"
        isPending={isRestarting}
        problem={problem}
        onSubmit={onRestart}
        onClose={onClose}
      >
        <p>It starts the next time you open Strander.</p>
        {found.startsEmpty && <AboutVersion {...found} notes="" />}
      </Dialog>
    )
  }
  return (
    <Dialog
      title={`Strander ${found.version} is available`}
      about={`You have ${current}.`}
      action="Update"
      leave="Not now"
      problem={install.error ? errorWords(install.error) : undefined}
      onSubmit={() => install.mutate(found.version)}
      onClose={onClose}
    >
      <AboutVersion {...found} />
    </Dialog>
  )
}
