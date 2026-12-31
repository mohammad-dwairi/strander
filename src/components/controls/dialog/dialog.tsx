import type { FC, ReactNode, SubmitEvent } from 'react'
import { Dialog as AriaDialog, Modal, ModalOverlay } from 'react-aria-components'

import type { Colour } from '@ipc/types/colour'
import { Banner } from '../banner'
import { Button, Buttons } from '../button'
import type { IconName } from '../icon'
import styles from './dialog.module.css'
import { Head } from './head'

/** What a sign is of, which gives it its colour. */
export type SignOf = 'canvas' | 'tour' | 'tracker' | 'folder' | 'reminder'

export interface DialogProps {
  readonly title: string
  readonly children: ReactNode
  /** The mark of whom or what it is about, before the title. */
  readonly mark?: ReactNode
  /** What it is about, in one sentence right under the title. */
  readonly about?: string
  /** What stands at the end of the line of the title, such as a way to take all of it back. */
  readonly end?: ReactNode
  /** The words of the action, which name it: "Create project". Nothing where there is only something to look at. */
  readonly action?: string
  /** Another way to do it, beside the action. */
  readonly other?: { readonly words: string; readonly onPress: () => void }
  /** The words of the way out. */
  readonly leave?: string
  /** Whether it comes without being asked for, so that it is read out at once. */
  readonly isAlert?: boolean
  /** For a long list, which needs the room, and `most` for one with a list of its groups beside it. */
  readonly isWide?: boolean | 'most'
  /** The sign of what it makes, large and in its colour, before the title and the sentence. */
  readonly sign?: { readonly icon: IconName; readonly of: SignOf }
  /** What it makes, drawn beside the task, which makes it wide. It says nothing that the task does not. */
  readonly picture?: ReactNode
  /** The same, drawn above the task. */
  readonly top?: ReactNode
  /** The colour of the project that it is about, where that is not the one on screen. */
  readonly colour?: Colour
  readonly kind?: 'primary' | 'danger'
  /** Whether the action has the focus at the start, so that Return does it where there is no field to write in. */
  readonly startsAtAction?: boolean
  /** While the action is under way, it cannot be started again. */
  readonly isPending?: boolean
  /** Why the last try failed. */
  readonly problem?: string
  /** What stands apart from the task, under it. */
  readonly apart?: ReactNode
  /** Called when every field of the content is valid. The dialog stays open until the caller removes it. */
  readonly onSubmit?: () => void
  /** Called when the person leaves with Escape or that way out. */
  readonly onClose: () => void
}

/** One task over the window. It holds the focus, and gives it back to the control that had it. Return submits it. */
export const Dialog: FC<DialogProps> = ({
  title,
  children,
  mark,
  end,
  about,
  action,
  other,
  leave = 'Cancel',
  isAlert = false,
  isWide = false,
  sign,
  picture,
  top,
  colour,
  kind = 'primary',
  startsAtAction = false,
  isPending,
  problem,
  apart,
  onSubmit,
  onClose
}) => {
  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    if (!isPending) {
      onSubmit?.()
    }
  }
  return (
    <ModalOverlay
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose()
        }
      }}
      className={styles.overlay}
    >
      <Modal data-wide={(picture ? true : isWide) || undefined} data-accent={colour} className={styles.modal}>
        <AriaDialog role={isAlert ? 'alertdialog' : 'dialog'} className={styles.dialog}>
          {picture && (
            <div aria-hidden className={styles.picture}>
              {picture}
            </div>
          )}
          <div className={styles.task}>
            {top && (
              <div aria-hidden className={styles.top}>
                {top}
              </div>
            )}
            <Head title={title} mark={mark} sign={sign} end={end} about={about} />
            <form onSubmit={submit} className={styles.form}>
              <div className={styles.body}>
                {children}
                {problem && <Banner>{problem}</Banner>}
                {apart && <div className={styles.apart}>{apart}</div>}
              </div>
              <footer className={styles.footer}>
                <Buttons>
                  <Button onPress={onClose}>{leave}</Button>
                  {other && <Button onPress={other.onPress}>{other.words}</Button>}
                  {action && (
                    <Button kind={kind} isAnswer type="submit" isPending={isPending} autoFocus={startsAtAction}>
                      {action}
                    </Button>
                  )}
                </Buttons>
              </footer>
            </form>
          </div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  )
}
