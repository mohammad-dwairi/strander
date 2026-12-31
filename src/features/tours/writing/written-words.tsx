import type { FC, KeyboardEvent, ReactNode } from 'react'

import { WritingField } from '@components/controls'
import { Editor } from '@components/editor'
import { type FileLinks, FileLinksContext } from '@components/links'
import type { TourStep } from '@ipc/types/tour-step'
import styles from '../slides.module.css'
import type { Change } from './edits'

interface WrittenWordsProps {
  readonly step: TourStep
  readonly links?: FileLinks
  readonly autoFocus: boolean
  readonly onChange: (change: Change<TourStep>) => void
  /** What stands below them. */
  readonly children?: ReactNode
}

/** Goes on in the text after the title. */
const goToText = ({ key, currentTarget, nativeEvent }: KeyboardEvent) => {
  if (key === 'Enter' && !nativeEvent.isComposing) {
    const column = currentTarget.closest('[data-column]')
    column?.querySelector<HTMLElement>('[contenteditable=true]')?.focus()
  }
}

/** What a step says, written where it is read. */
export const WrittenWords: FC<WrittenWordsProps> = ({ step, links, autoFocus, onChange, children }) => (
  <div data-column="" tabIndex={-1} className={styles.text}>
    <div className={styles.words}>
      <h2 className={styles.title}>
        <WritingField
          label="Title of the step"
          value={step.title}
          maxLength={120}
          placeholder="What is there to understand?"
          isLine
          autoFocus={autoFocus}
          onChange={(title) => onChange((step) => ({ ...step, title }))}
          onKeyDown={goToText}
        />
      </h2>
      <FileLinksContext value={links}>
        <div className={styles.written}>
          <Editor
            label="Text of the step"
            text={step.text}
            level={3}
            maxLength={10_000}
            placeholder="Why is it so? Write it here, or type / for a drawing, a table or a canvas."
            onChange={(text) => onChange((step) => ({ ...step, text }))}
          />
        </div>
      </FileLinksContext>
      {children}
    </div>
  </div>
)
