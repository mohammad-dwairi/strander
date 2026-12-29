import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, renameSync } from 'node:fs'

/** The folder that the build of these tests chooses, where the person would in the dialog of the system. */
export const FOLDER = '/tmp/strander-e2e-codebase'

/** What it is pushed to. */
export const REMOTE = '/tmp/strander-e2e-remote.git'

/** Starts both empty, so that no test finds what another run left. What was there stays beside them, under another name. */
export const startEmpty = () => {
  const before = `before-${Date.now()}`
  for (const place of [FOLDER, REMOTE]) {
    if (existsSync(place)) {
      renameSync(place, `${place}-${before}`)
    }
  }
  mkdirSync(FOLDER)
  execFileSync('git', ['init', FOLDER])
}
