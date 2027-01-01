import { type FC, useState } from 'react'

import { Dialog, Icon } from '@components/controls'
import type { WaitingApp } from '@ipc/types/waiting-app'
import { useDecide } from '@records/agent'
import { andWords, errorWords } from '@records/words'
import { useWorkspaces } from '@records/workspace'
import { FolderAdvice } from '../advice'
import { AppMark } from '../mark'
import styles from './access.module.css'
import { AccessSwitch } from './access-switch'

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
  10: 'Ask questions and suggest answers, while only you decide'
}

/** How many workspaces are named. */
const NAMED = 3

/** "Acme and Family" */
const workspacesWords = (names: readonly string[]) => {
  if (names.length === 0) {
    return 'the workspaces you create'
  }
  const more = names.length - NAMED
  return andWords(more > 1 ? [...names.slice(0, NAMED), `${more} more`] : names)
}

/** Asks about one app. It says only what the person has to know to decide, because nobody reads a long one. */
export const Approval: FC<WaitingApp> = ({ name: app, covered, usedPersonal }) => {
  const decide = useDecide()
  const [usesPersonal, setUsesPersonal] = useState(usedPersonal)
  const others = (useWorkspaces().data ?? []).filter(({ isPersonal }) => !isPersonal).map(({ name }) => name)
  const say = (isAllowed: boolean) => {
    if (!decide.isPending) {
      decide.mutate({ app, isAllowed, usesPersonal })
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
        <p>
          It can read and change everything in {workspacesWords(others)}. You can undo its changes. What it reads goes
          to the company behind its AI.
        </p>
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
      <AccessSwitch
        label={`${app} can use Home`}
        isOn={usesPersonal}
        isDisabled={decide.isPending}
        onChange={setUsesPersonal}
      >
        <span className={styles.about}>
          <span className={styles.strong}>Include Home</span>
          <span className={styles.muted}>Your own projects, scratches, and reminders</span>
        </span>
      </AccessSwitch>
      <FolderAdvice />
      <p className={styles.warning}>
        <Icon name="warning" />
        <span>Strander can’t check this name. Allow it only if you connected {app} just now.</span>
      </p>
    </Dialog>
  )
}
