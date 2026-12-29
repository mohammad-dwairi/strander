import { useQueryClient } from '@tanstack/react-query'

/** How long a copy waits for what it shows, in milliseconds. What is not there by then says so itself, or is empty. */
const PATIENCE = 8000

/** Waits until everything that `drawn` shows was read, so that no copy goes without it. */
export const useWhenRead = () => {
  const cache = useQueryClient()
  return async (drawn: Element) => {
    const isReading = () =>
      drawn.querySelector('[aria-busy="true"]') !== null ||
      cache.isFetching({
        predicate: ({ state }) => state.status === 'pending'
      }) > 0
    const end = Date.now() + PATIENCE
    while (isReading() && Date.now() < end) {
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
  }
}
