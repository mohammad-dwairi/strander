import { Button } from "react-aria-components";
import { FindMenu } from "../../components/FindMenu";
import { Icon } from "../../components/Icon";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import styles from "./Details.module.css";
import { KindIcon } from "./KindIcon";

export interface LinkPickerProps {
  readonly label: string;
  readonly items: readonly ItemSummary[];
  readonly onPick: (id: string) => void;
}

/** A button that finds one of the items by its name, to link it. */
export function LinkPicker({ label, items, onPick }: LinkPickerProps) {
  return (
    <FindMenu
      label={label}
      trigger={
        <Button className={`${styles.row} ${styles.add}`}>
          <Icon name="plus" />
          {label}
        </Button>
      }
      rows={items.map(({ id, kind, title }) => ({
        id,
        name: title,
        icon: <KindIcon kind={kind} />,
      }))}
      onPick={onPick}
    />
  );
}
