import { type FC, useState } from 'react'

import { Button } from '@components/controls'
import styles from '../slides.module.css'
import type { StillRightProps } from '../still-right'
import { Strand } from '../strand'
import { ChosenFile, type Finder } from './chosen-file'
import { isBlankStep } from './edits'
import { type CodeOfStep, useWrittenCode } from './use-written-code'
import { WrittenCard } from './written-card'
import { WrittenWords } from './written-words'

export interface WrittenStepProps extends CodeOfStep {
  readonly finder: Finder
  readonly onStillRight: StillRightProps['onStillRight']
}

/** A step while it is written. It looks as it does for a reader, with the whole file beside it to choose lines in. */
export const WrittenStep: FC<WrittenStepProps> = ({ finder, onStillRight, ...of }) => {
  const { step, place, onChange } = of
  const [isNew] = useState(isBlankStep(step))
  const written = useWrittenCode(of)
  const { code, shown, choosing, chooseFor, words, lit, links } = written
  const card = !choosing && code && shown && (
    <WrittenCard
      key={code.file}
      code={code}
      found={shown}
      own={step.code}
      pull={place.pull}
      written={written}
      onStillRight={onStillRight}
    />
  )
  const beside = choosing ? (
    <ChosenFile
      key={choosing}
      written={written}
      project={place.project}
      finder={finder}
      hasFile={step.code !== null}
      autoFocus={!isNew || choosing === 'words'}
    />
  ) : (
    card
  )
  return (
    <>
      <div className={beside ? styles.pair : styles.alone}>
        <WrittenWords step={step} links={links} autoFocus={isNew} onChange={onChange}>
          {!beside && (
            <p className={styles.more}>
              <Button icon="code" onPress={() => chooseFor('step')}>
                Choose a file
              </Button>
            </p>
          )}
        </WrittenWords>
        {beside && <div className={styles.beside}>{beside}</div>}
      </div>
      {words && lit && <Strand words={words} />}
    </>
  )
}
