import { usePanelShown } from '@app/panels'

export type Left = 'contents' | 'linked folders' | 'trackers' | 'code' | 'commit' | 'pull requests'

/**
 * What is at the left, where these take turns: the contents, and of the open project its linked folders, its trackers, its code, what was
 * changed in that and its pull requests. Only the person changes it, and what is open stays open meanwhile.
 */
export const useLeftPanel = (hasProject: boolean, hasGit: boolean) => {
  const [isContentsShown, setContentsShown] = usePanelShown('contents', true)
  const [isLinkedOpen, setLinkedOpen] = usePanelShown('linked-folders', false)
  const [isTrackersOpen, setTrackersOpen] = usePanelShown('trackers', false)
  const [isCodeOpen, setCodeOpen] = usePanelShown('code', false)
  const [isCommitOpen, setCommitOpen] = usePanelShown('commit', false)
  const [isPullsOpen, setPullsOpen] = usePanelShown('pull-requests', false)
  const shown: readonly (readonly [Left, boolean])[] = [
    ['commit', hasProject && isCommitOpen && hasGit],
    ['pull requests', hasProject && isPullsOpen && hasGit],
    ['code', hasProject && isCodeOpen],
    ['trackers', hasProject && isTrackersOpen],
    ['linked folders', hasProject && isLinkedOpen],
    ['contents', isContentsShown]
  ]
  const left = shown.find(([, isShown]) => isShown)?.[0]
  const showLeft = (panel?: Left) => {
    setCommitOpen(panel === 'commit')
    setPullsOpen(panel === 'pull requests')
    setCodeOpen(panel === 'code')
    setTrackersOpen(panel === 'trackers')
    setLinkedOpen(panel === 'linked folders')
    // The others are there in a project alone, and leave the contents as they are everywhere else.
    if (!panel || panel === 'contents') {
      setContentsShown(panel === 'contents')
    }
  }
  return {
    left,
    showLeft,
    /** Shows a panel at the left, or hides it when it is there. */
    switchLeft: (panel: Left) => showLeft(left === panel ? undefined : panel)
  }
}
