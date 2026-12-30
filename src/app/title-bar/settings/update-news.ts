import type { UpdateState } from '@ipc/types/update-state'

/** What the menu of the gear says of the newer Strander that is there, and whether the person has something to do for it. */
export const updateNews = (update?: UpdateState | null) => {
  const version = update?.found?.version
  if (!version) {
    return undefined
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
