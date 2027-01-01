import { type FC, useState } from 'react'

import { Button, Dialog, Icon } from '@components/controls'
import type { WaitingApp } from '@ipc/types/waiting-app'
import { useDecide } from '@records/agent'
import { useAiAccess } from '@records/ai-access'
import { count, errorWords } from '@records/words'
import { FolderAdvice } from '../advice'
import { AppMark } from '../mark'
import styles from './access.module.css'
import { AccessDialog } from './access-dialog'

/**
 * What apps can do since an approval covers it, by the number that the core counts, `COVERS`, in a few words each. An approval
 * before has not said it.
 */
const added: Readonly<Record<number, string>> = {
  2: 'Create and change projects, canvases, trackers, and reminders',
  3: 'Read the pull request you have open, and draft comments that only you can send',
  6: 'Link items of a tracker to pull requests',
  7: 'Create and change pages of HTML',
  8: 'Put code into these pages, which runs only when you press Run',
  9: 'Create and change tours of your code',
  10: 'Ask questions and suggest answers, while only you decide',
  11: 'Read your comments on documents and answer them, while only you close them'
}

interface ApprovalProps extends WaitingApp {
  readonly now: Date
}

/** Asks about one app. It says only what the person has to know to decide, because nobody reads a long one. */
export const Approval: FC<ApprovalProps> = ({ name: app, covered, now }) => {
  const decide = useDecide()
  const { data: access } = useAiAccess()
  const [isChoosing, setChoosing] = useState(false)
  const projects = access?.places.filter(({ projectId }) => projectId !== null) ?? []
  const say = (isAllowed: boolean) => {
    if (!decide.isPending) {
      decide.mutate({ app, isAllowed })
    }
  }
  return (
    <Dialog
      isAlert
      mark={<AppMark app={app} />}
      title={covered === null ? `Let “${app}” use Strander?` : `Let “${app}” do more in Strander?`}
      action="Allow"
      leave="Don’t allow"
      isPending={decide.isPending}
      problem={errorWords(decide.error)}
      onSubmit={() => say(true)}
      onClose={() => say(false)}
    >
      {covered === null ? (
        <>
          <p>
            It can read and change the projects that are open to AI. You can undo its changes. What it reads goes to the
            company behind its AI.
          </p>
          {access && (
            <div className={styles.open}>
              <span>
                {projects.filter(({ isOpen }) => isOpen).length} of {count(projects.length, 'project')} open to AI
              </span>
              <Button kind="quiet" onPress={() => setChoosing(true)}>
                Change…
              </Button>
            </div>
          )}
          <FolderAdvice />
        </>
      ) : (
        <div>
          <p>Strander was updated, and apps can now also:</p>
          <ul className={styles.news}>
            {Object.entries(added)
              .filter(([since]) => Number(since) > covered)
              .map(([since, words]) => (
                <li key={since}>{words}</li>
              ))}
          </ul>
          <p>Without your yes, {app} can’t use Strander at all.</p>
        </div>
      )}
      <p className={styles.warning}>
        <Icon name="warning" />
        <span>Strander can’t check this name. Allow it only if you connected {app} just now.</span>
      </p>
      {isChoosing && <AccessDialog now={now} onClose={() => setChoosing(false)} />}
    </Dialog>
  )
}
