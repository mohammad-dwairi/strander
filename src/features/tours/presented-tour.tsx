import type { FC } from 'react'
import { Dialog, Modal, ModalOverlay } from 'react-aria-components'

import { TourPage, type TourPageProps } from './tour-page'
import styles from './tour-page.module.css'

export type PresentedTourProps = TourPageProps & Required<Pick<TourPageProps, 'onEnd'>>

/** A tour over the whole window, with nothing beside it. */
export const PresentedTour: FC<PresentedTourProps> = (props) => (
  <ModalOverlay
    isOpen
    // While it is written, Escape leaves a menu or a choice, and never the tour.
    isKeyboardDismissDisabled={props.isWritten}
    onOpenChange={(isOpen) => {
      if (!isOpen) {
        props.onEnd()
      }
    }}
    className={styles.overlay}
  >
    <Modal className={styles.whole}>
      <Dialog aria-label="Tour of code" className={styles.whole}>
        <TourPage {...props} />
      </Dialog>
    </Modal>
  </ModalOverlay>
)
