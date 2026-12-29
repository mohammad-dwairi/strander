import { useRecentItems } from '@records/reminder'

/** How many items the person can go on with from here. */
const MOST = 3

/** What was worked on last in a workspace. */
export const useLastItems = (workspaceId: string) => {
  const { data, error, refetch } = useRecentItems(workspaceId)
  return {
    // The sidebar has the scratches, which are seldom gone on with.
    last: (data ?? []).filter(({ item }) => item.kind !== 'scratch').slice(0, MOST),
    hasNone: data?.length === 0,
    error,
    retry: () => void refetch()
  }
}
