import type { Root } from "hast";
import {
  startTransition,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import { readSyntaxAside, readTreeAside } from "./readAside";
import { readSyntax, readTree } from "./tree";

/**
 * The longest text that is read at once, in UTF-16 code units. The time a text can be made to take grows with the
 * square of its length: up to here it is under a tenth of a second.
 */
export const SHORT = 2000;

const refused = "refused";

type Now<Of> = (text: string) => Of;
type Aside<Of> = (wanted: AbortSignal, text: string) => Promise<Of | undefined>;

function tryNow<Of>(read: Now<Of>, text: string): Of | typeof refused {
  try {
    return read(text);
  } catch {
    return refused;
  }
}

/** What a text is read into: at once for a short one, and `waiting` until a longer one was read beside the page. */
function useRead<Of>(
  text: string,
  readNow: Now<Of>,
  readAside: Aside<Of>,
): Of | "waiting" | typeof refused {
  const isShort = text.length <= SHORT;
  const now = useMemo(
    () => (isShort ? tryNow(readNow, text) : undefined),
    [isShort, readNow, text],
  );
  const [aside, setAside] = useState<{
    of: string;
    read: Of | typeof refused;
  }>();
  useEffect(() => {
    if (isShort) return;
    const wanted = new AbortController();
    void readAside(wanted.signal, text).then((read) => {
      if (!wanted.signal.aborted)
        startTransition(() => setAside({ of: text, read: read ?? refused }));
    });
    return () => wanted.abort();
  }, [isShort, readAside, text]);
  return now ?? (aside?.of === text ? aside.read : "waiting");
}

/** The tree of what is drawn of a text. */
export function useTree(text: string): Root | "waiting" | typeof refused {
  const prefix = useId();
  return useRead(
    text,
    useCallback((text: string) => readTree(text, prefix), [prefix]),
    useCallback(
      (wanted: AbortSignal, text: string) =>
        readTreeAside(wanted, text, prefix),
      [prefix],
    ),
  );
}

/** What a text says, for the editor. */
export const useSyntax = (text: string) =>
  useRead(text, readSyntax, readSyntaxAside);
