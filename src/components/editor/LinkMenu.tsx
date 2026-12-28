import type { ReactNode } from "react";
import { Icon } from "../Icon";
import { ContextMenu, MenuItem, MenuLine, MenuSection } from "../Menu";
import { copyText } from "../copyText";
import { type Form, formOf, shownAs } from "../markdown/live";
import { recordAt } from "../markdown/recordLinks";

export interface LinkMenuProps {
  /** Where its corner is, in the window. */
  readonly at: { readonly x: number; readonly y: number };
  /** Where the link leads to, as it is written. */
  readonly href: string;
  /** What it says. */
  readonly words: string;
  /** Whether other words stand around the link, which stays there then: what it leads to is shown below them. */
  readonly isInText?: boolean;
  /** Nothing while it leads nowhere. */
  readonly onOpen?: () => void;
  /** Nothing where only a link can be. */
  readonly onShow?: (form: Form) => void;
  /** Asks for something else to link to. */
  readonly onReplace: () => void;
  readonly onClose: () => void;
  /** What else can be chosen of what is shown, as a section. */
  readonly children?: ReactNode;
}

const forms = [
  { form: "whole", name: "Preview", icon: "page" },
  { form: "card", name: "Compact card", icon: "card" },
  { form: "link", name: "Link", icon: "text" },
] as const;

/** Copies a link as it stands in a text, so that it is one again wherever it is pasted. */
function copyLink(words: string, href: string) {
  const link = document.createElement("span");
  link.className = "selectable";
  const said = words.replace(/[\\[\]*_`<~]/g, "\\$&");
  link.textContent = `[${said}](${shownAs(href, "whole")})`;
  document.body.append(link);
  copyText(link.textContent, link);
  link.remove();
}

/** What can be done with a link to something of Strander: to open it, and how it is shown in the text. */
export function LinkMenu({
  at,
  href,
  words,
  isInText = false,
  onOpen,
  onShow,
  onReplace,
  onClose,
  children,
}: LinkMenuProps) {
  // There is no more of a ticket to see than its card.
  const isOfTicket = recordAt(href)?.kind === "ticket";
  const offered = forms.filter(
    ({ form }) =>
      !(isInText && form === "link") && !(isOfTicket && form === "whole"),
  );
  const now = formOf(href);
  const form = isOfTicket && now === "whole" ? "card" : now;
  return (
    <ContextMenu label="Link options" at={at} onClose={onClose}>
      <MenuItem
        icon={<Icon name="open" />}
        name="Open"
        isDisabled={!onOpen}
        onAction={onOpen}
      />
      <MenuItem
        icon={<Icon name="pencil" />}
        name="Change…"
        onAction={onReplace}
      />
      <MenuItem
        icon={<Icon name="copy" />}
        name="Copy link"
        onAction={() => copyLink(words, href)}
      />
      {onShow && (
        <>
          <MenuLine />
          <MenuSection title={isInText ? "Show below as" : "Show as"}>
            {offered.map(({ form: one, name, icon }) => (
              <MenuItem
                key={one}
                icon={<Icon name={icon} />}
                name={name}
                isCurrent={!isInText && one === form}
                onAction={() => onShow(one)}
              />
            ))}
          </MenuSection>
        </>
      )}
      {children}
    </ContextMenu>
  );
}
