import { createContext, type ReactNode } from "react";
import { fileOf } from "./fileLinks";
import { recordAt } from "./recordLinks";

/** A link that stands alone in its paragraph, and leads to something of Strander. */
export interface LivePart {
  readonly href: string;
  readonly words: string;
}

export interface LiveControls {
  /** Stands beside the name. */
  readonly beside: ReactNode;
  /** Gives the link another address, which says what is shown of the same thing. */
  readonly onChange: (href: string) => void;
}

/** What a text can show as it is now, and open. Only who draws an item gives it. */
export interface Live {
  /** What the records are called by now that were asked about, by the addresses of the links, and null for one that is gone. */
  readonly names: ReadonlyMap<string, string | null>;
  /** Has the records of these addresses looked up from now on. */
  readonly ask: (hrefs: readonly string[]) => void;
  /** Shows the record of an address. */
  readonly open: (href: string) => void;
  /** Draws what a link leads to, with what the person can do with it where it is written. */
  readonly draw: (part: LivePart, controls?: LiveControls) => ReactNode;
  /** Lets the person choose what to link to, or gives nothing. It gets the address that the link has now. */
  readonly choose: (href?: string) => Promise<ChosenLink | undefined>;
}

/** What a person chose to link to, with the words for it. The address is empty to take the link away. */
export type ChosenLink = LivePart;

/** Whether a link leads to something of Strander, which can be shown as it is now. */
export const isOwn = (href?: string) =>
  recordAt(href) !== undefined || fileOf(href) !== undefined;

const STAYS = /[?&]as=link(?=[&#]|$)/;

/** Whether a link is drawn as what it leads to when it stands alone. A person can say that it stays a link. */
export const isLive = (href = "") => isOwn(href) && !STAYS.test(href);

/** The address of a link that stays one, also alone. */
export function asLink(href: string) {
  if (!isLive(href)) return href;
  const [, way, part] = /^([^#]*)(.*)$/s.exec(href)!;
  return `${way}${way.includes("?") ? "&" : "?"}as=link${part}`;
}

/** The address of one that is drawn as what it leads to. */
export const asCard = (href: string) =>
  href.replace(/([?&])as=link(&|(?=#|$))/, (_, sign: string, next: string) =>
    next ? sign : "",
  );

/** Nothing for a text whose links lead nowhere, such as one that somebody else wrote. */
export const LiveContext = createContext<Live | undefined>(undefined);
