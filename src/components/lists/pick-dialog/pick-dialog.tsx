import type { FC } from 'react'
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components'

import { dialogStyles as dialog } from '@components/controls'
import { PickList, type PickListProps } from './pick-list'

export interface PickDialogProps extends Omit<PickListProps, 'autoFocus' | 'parts'> {
  /** Called when the person leaves with Escape or a press beside it. */
  readonly onClose: () => void
}

/** One choice from a list, found by typing. */
export const PickDialog: FC<PickDialogProps> = ({ onClose, ...list }) => (
  <ModalOverlay
    isOpen
    isDismissable
    onOpenChange={(isOpen) => {
      if (!isOpen) {
        onClose()
      }
    }}
    className={dialog.overlay}
  >
    <Modal className={dialog.modal}>
      <Dialog className={dialog.dialog}>
        <Heading slot="title" className={dialog.title}>
          {list.title}
        </Heading>
        <PickList {...list} autoFocus />
      </Dialog>
    </Modal>
  </ModalOverlay>
)
