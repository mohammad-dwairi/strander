import { type FC, useState } from 'react'
import { Button as ChipButton } from 'react-aria-components'

import { Banner, Button, Dialog, Hint, Icon, MenuItem, MoreMenu } from '@components/controls'
import type { Attachment } from '@ipc/types/attachment'
import type { RefusedFile } from '@ipc/types/refused-file'
import type { TrackerAt } from '@ipc/types/tracker-at'
import { type AttachmentTask, useAttach, useAttachmentTask } from '@records/tracker'
import { errorWords, sizeWords } from '@records/words'
import styles from './attachments.module.css'

export interface AttachmentsProps {
  readonly tracker: TrackerAt
  readonly ticketId: string
  readonly attachments: readonly Attachment[]
}

/** The files of a ticket. A click opens one in its app, or saves a copy when it is of a kind that Strander never opens. */
export const Attachments: FC<AttachmentsProps> = ({ tracker, ticketId, attachments }) => {
  const attach = useAttach(tracker, ticketId)
  const task = useAttachmentTask(tracker, ticketId)
  const [deleted, setDeleted] = useState<Attachment>()
  const run = (what: AttachmentTask['do'], { id }: Attachment) => {
    // What failed before is over once the person goes on.
    attach.reset()
    task.mutate({ do: what, id }, { onSettled: () => setDeleted(undefined) })
  }
  const failure = attach.error ?? task.error

  return (
    <>
      {failure && <Banner>{errorWords(failure)}</Banner>}
      {attach.data?.refused.map((file, index) => (
        <Banner key={index}>{refusedWords(file)}</Banner>
      ))}
      <div className={styles.files}>
        {attachments.length > 0 && (
          <ul className={styles.list}>
            {attachments.map((attachment) => {
              const { id, name, size, canOpen } = attachment
              return (
                <li key={id} className={styles.file}>
                  <ChipButton
                    className={styles.open}
                    aria-label={`${canOpen ? 'Open' : 'Save a copy of'} ${name}`}
                    onPress={() => run(canOpen ? 'open' : 'save', attachment)}
                  >
                    <Icon name="paperclip" />
                    <Hint text={name} className={styles.name}>
                      {name}
                    </Hint>
                    <span className={styles.size}>{sizeWords(size)}</span>
                  </ChipButton>
                  <MoreMenu>
                    {canOpen && (
                      <MenuItem icon={<Icon name="document" />} name="Open" onAction={() => run('open', attachment)} />
                    )}
                    <MenuItem
                      icon={<Icon name="down" />}
                      name="Save a copy…"
                      onAction={() => run('save', attachment)}
                    />
                    <MenuItem
                      isDanger
                      icon={<Icon name="trash" />}
                      name="Delete…"
                      onAction={() => setDeleted(attachment)}
                    />
                  </MoreMenu>
                </li>
              )
            })}
          </ul>
        )}
        <Button
          kind="quiet"
          icon="plus"
          isDisabled={attach.isPending}
          onPress={() => {
            task.reset()
            attach.mutate()
          }}
        >
          Attach files
        </Button>
      </div>
      {deleted && (
        <Dialog
          title={`Delete “${deleted.name}”?`}
          action="Delete file"
          kind="danger"
          isPending={task.isPending}
          onSubmit={() => run('delete', deleted)}
          onClose={() => setDeleted(undefined)}
        >
          <p>
            Strander’s copy of the file is deleted. The file that you chose stays where it is on your Mac. This can’t be
            undone.
          </p>
        </Dialog>
      )}
    </>
  )
}

const refusedWords = ({ name, error }: RefusedFile) =>
  `${name ? `“${name}”` : 'A file'} was not attached. ${errorWords(error)}`
