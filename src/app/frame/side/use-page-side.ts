import { useFrameModel } from '../model/frame-model'

/** What a side of the page shows, and whether it is the one in use. Home covers both. */
export const usePageSide = (side: 0 | 1) => {
  const { state, onScreen } = useFrameModel()
  const { used, both, isOwnHome } = onScreen.sides
  const isUsed = isOwnHome || side === state.places.at
  return { isUsed, shown: isUsed ? used : both[1] }
}
