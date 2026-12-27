import type { FormEvent, ReactNode } from "react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { Banner } from "./Banner";
import { Button } from "./Button";
import { Buttons } from "./Buttons";
import styles from "./Dialog.module.css";

export interface DialogProps {
  readonly title: string;
  readonly children: ReactNode;
  /** The words of the action, which name it: "Create project". */
  readonly action: string;
  readonly kind?: "primary" | "danger";
  /** While the action is under way, it cannot be started again. */
  readonly isPending: boolean;
  /** Why the last try failed. */
  readonly problem?: string;
  /** What stands apart from the task, under it. */
  readonly apart?: ReactNode;
  /** Called when every field of the content is valid. The dialog stays open until the caller removes it. */
  readonly onSubmit: () => void;
  /** Called when the person leaves with Escape or "Cancel". */
  readonly onClose: () => void;
}

/** One task over the window. It holds the focus, and gives it back to the control that had it. Return submits it. */
export function Dialog({
  title,
  children,
  action,
  kind = "primary",
  isPending,
  problem,
  apart,
  onSubmit,
  onClose,
}: DialogProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!isPending) onSubmit();
  };
  return (
    <ModalOverlay
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      className={styles.overlay}
    >
      <Modal className={styles.modal}>
        <AriaDialog className={styles.dialog}>
          <Heading slot="title" className={styles.title}>
            {title}
          </Heading>
          <form onSubmit={submit} className={styles.form}>
            <div className={styles.body}>
              {children}
              {problem && <Banner>{problem}</Banner>}
              {apart}
            </div>
            <footer className={styles.footer}>
              <Buttons>
                <Button onPress={onClose}>Cancel</Button>
                <Button kind={kind} type="submit" isPending={isPending}>
                  {action}
                </Button>
              </Buttons>
            </footer>
          </form>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
