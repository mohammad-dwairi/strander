import { Icon } from "../../../components/controls";
import type { ItemKind } from "../../../ipc/types/item-kind";
import styles from "./kind-icon.module.css";

export function KindIcon({ kind }: { readonly kind: ItemKind }) {
  return (
    <span data-kind={kind} className={styles.icon}>
      <Icon name={kind} />
    </span>
  );
}
