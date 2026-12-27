import { Icon } from "../../components/Icon";
import { MenuItem } from "../../components/Menu";
import type { PinPage } from "../../ipc/types/PinPage";

export interface PinItemsProps {
  /** The home pages that it can be on: what is in no project can be on Home alone. */
  readonly pages: readonly PinPage[];
  readonly isPinned: (page: PinPage) => boolean;
  readonly onPin: (page: PinPage, isPinned: boolean) => void;
}

const words: Record<PinPage, { readonly pin: string; readonly unpin: string }> =
  {
    project: {
      pin: "Pin to the project’s home",
      unpin: "Unpin from the project’s home",
    },
    home: { pin: "Pin to Home", unpin: "Unpin from Home" },
  };

/** What the menu of an item or of a tracker offers to pin it, one for each home page. */
export function PinItems({ pages, isPinned, onPin }: PinItemsProps) {
  return pages.map((page) => (
    <MenuItem
      key={page}
      icon={<Icon name={isPinned(page) ? "pin-off" : "pin"} />}
      name={isPinned(page) ? words[page].unpin : words[page].pin}
      onAction={() => onPin(page, !isPinned(page))}
    />
  ));
}
