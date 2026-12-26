import { Icon } from "../../components/Icon";
import type { ItemKind } from "../../ipc/types/ItemKind";
import styles from "./KindIcon.module.css";

export function KindIcon({ kind }: { readonly kind: ItemKind }) {
  return (
    <span data-kind={kind} className={styles.icon}>
      <Icon name={kind} />
    </span>
  );
}
