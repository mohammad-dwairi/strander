import { useState } from "react";

const KEY = "share-left";

export const HALF = 0.5;

/** The least and the most of the page that the left side can have. */
export const LEAST = 0.2;

export const MOST = 0.8;

/** How much of the page the person gave to the left side on this Mac, or half of it. */
export function useShare() {
  const [share, setShare] = useState(() => {
    try {
      const kept = Number(localStorage.getItem(KEY) ?? HALF);
      return kept >= LEAST && kept <= MOST ? kept : HALF;
    } catch {
      return HALF;
    }
  });
  return {
    share,
    onShare(share: number) {
      setShare(share);
      try {
        localStorage.setItem(KEY, String(share));
      } catch {
        // Storage that is refused or full changes only how the next launch parts the page.
      }
    },
  };
}
