import { Button } from "react-aria-components";
import { Icon } from "../../components/controls";
import styles from "./contents.module.css";

export function Chevron({ isOpen }: { readonly isOpen: boolean }) {
  return (
    <Button slot="chevron" className={styles.chevron}>
      <Icon name={isOpen ? "chevron-down" : "chevron-right"} />
    </Button>
  );
}
