import type { UpdateState } from '@ipc/types/update-state'

/** What the menu of the gear says of a newer Strander, and whether that is news for the person. */
export const updateWords = (update?: UpdateState | null) => {
  const version = update?.found?.version
  if (!version) {
    return { name: 'Check for updates…', isNews: false }
  }
  switch (update.stage.is) {
    case 'waiting':
      return { name: `Update to Strander ${version}…`, isNews: true }
    case 'downloading':
      return { name: `Updating to Strander ${version}…`, isNews: false }
    case 'installed':
      return { name: `Restart for Strander ${version}…`, isNews: true }
  }
}
