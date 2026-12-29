import { existsSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

/** The profile under which the tests start the app. */
export const PROFILE = 'e2e'

const identifierIn = (file: string) =>
  (
    JSON.parse(readFileSync(`src-tauri/${file}`, 'utf8')) as {
      identifier: string
    }
  ).identifier

/** Where the system keeps the folders of apps. */
const ofApps = () =>
  process.platform === 'darwin'
    ? join(homedir(), 'Library/Application Support')
    : (process.env.XDG_DATA_HOME ?? join(homedir(), '.local/share'))

/**
 * Removes what an earlier run left in the app of the tests, which holds only so many workspaces. It refuses any folder but
 * the one of that app, so that nothing of a person is ever lost.
 */
export const clearOwnFolder = () => {
  const identifier = identifierIn('tauri.e2e.conf.json')
  if (identifier !== `${identifierIn('tauri.conf.json')}.tests`) {
    throw new Error('The app of the tests has to be another one.')
  }
  const apps = ofApps()
  if (!existsSync(apps)) {
    return
  }
  const folder = join(realpathSync(apps), identifier, 'profiles', PROFILE)
  if (!existsSync(folder)) {
    return
  }
  if (realpathSync(folder) !== folder) {
    throw new Error('The folder of the tests leads to another one.')
  }
  rmSync(folder, { recursive: true })
}
