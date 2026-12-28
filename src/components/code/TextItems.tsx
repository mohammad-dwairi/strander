import { Icon } from "../Icon";
import { MenuItem, MenuLine } from "../Menu";
import { afterClosing, type TextActions } from "./codeMenu";

export interface TextItemsProps {
  readonly text: TextActions;
  /** Closes the menu that they are in. */
  readonly onClose: () => void;
}

/** What every menu of a text of code begins with. */
export function TextItems({ text, onClose }: TextItemsProps) {
  const { cut, copy, paste, find, isSelected } = text;
  const after = (act: () => void) => afterClosing(onClose, act);
  return (
    <>
      {cut && (
        <MenuItem
          icon={<Icon name="cut" />}
          name="Cut"
          fixedKeys="⌘X"
          isDisabled={!isSelected}
          onAction={after(cut)}
        />
      )}
      <MenuItem
        icon={<Icon name="copy" />}
        name="Copy"
        fixedKeys="⌘C"
        isDisabled={!isSelected}
        onAction={after(copy)}
      />
      {paste && (
        <MenuItem
          icon={<Icon name="paste" />}
          name="Paste"
          fixedKeys="⌘V"
          onAction={after(paste)}
        />
      )}
      <MenuLine />
      <MenuItem
        icon={<Icon name="find" />}
        name="Find in file"
        keysOf="find"
        onAction={after(find)}
      />
    </>
  );
}
