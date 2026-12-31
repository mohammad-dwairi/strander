import { useKeptSize } from '@components/controls'

export const HALF = 0.5

/** The least and the most of the page that the left side can have. */
export const LEAST = 0.2

export const MOST = 0.8

/** How much of the page the person gave to the left side on this Mac, or half of it. */
export const useShare = () => useKeptSize('share-left', HALF, LEAST, MOST)
