import { startTransition, useEffect, useId, useMemo, useState } from "react";
import { readAside } from "./readAside";
import type { Root } from "hast";
import { readTree } from "./tree";

/**
 * The longest text that is read at once, in UTF-16 code units. The time a text can be made to take grows with the
 * square of its length: up to here it is under a tenth of a second.
 */
const SHORT = 2000;

const refused = "refused";

function readNow(text: string, prefix: string): Root | typeof refused {
  try {
    return readTree(text, prefix);
  } catch {
    return refused;
  }
}

/** The tree of a text: at once for a short one, and `waiting` until a longer one was read beside the page. */
export function useTree(text: string): Root | "waiting" | typeof refused {
  const prefix = useId();
  const isShort = text.length <= SHORT;
  const now = useMemo(
    () => (isShort ? readNow(text, prefix) : undefined),
    [isShort, text, prefix],
  );
  const [aside, setAside] = useState<{
    of: string;
    tree: Root | typeof refused;
  }>();
  useEffect(() => {
    if (isShort) return;
    const wanted = new AbortController();
    void readAside(wanted.signal, text, prefix).then((tree) => {
      if (!wanted.signal.aborted)
        startTransition(() => setAside({ of: text, tree: tree ?? refused }));
    });
    return () => wanted.abort();
  }, [isShort, text, prefix]);
  return now ?? (aside?.of === text ? aside.tree : "waiting");
}
