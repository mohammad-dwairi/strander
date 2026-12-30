import { useIsLight } from '@components/appearance'

/** Whether a page is light: as the app, or as the app is not. */
export const useIsPageLight = (isTurned = false) => useIsLight() !== isTurned
