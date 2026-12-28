import type { ReactNode } from "react";
import { Button } from "react-aria-components";
import { Menu } from "../../../../components/controls";
import { Row } from "./row";
import styles from "./ticket-properties.module.css";

/** One choice among a few, with what it is now on the button that opens the others. */
export function Choice({
  name,
  value,
  children,
}: {
  readonly name: string;
  readonly value: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <Row name={name}>
      <Menu
        label={name}
        trigger={
          <Button aria-label={name} className={styles.value}>
            {value}
          </Button>
        }
      >
        {children}
      </Menu>
    </Row>
  );
}
