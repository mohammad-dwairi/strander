import type { FC } from 'react'
import { Button as AriaButton } from 'react-aria-components'

import { Banner, Button } from '@components/controls'
import { useExtension } from '@records/agent'
import { errorWords } from '@records/words'
import styles from './panel.module.css'
import { Step } from './step'

interface AddAsExtensionProps {
  /** The app, as the person knows it. */
  readonly name: string
  /** Whether AI apps can connect already. */
  readonly isOn: boolean
  /** Told when the app or the person has the extension. */
  readonly onTaken: () => void
}

/** The first step for an app that installs an extension. It asks the person itself before it does. */
export const AddAsExtension: FC<AddAsExtensionProps> = ({ name, isOn, onTaken }) => {
  const extension = useExtension()
  const hand = (way: 'open' | 'save') =>
    extension.mutate(way, {
      onSuccess: (isThere) => {
        if (isThere) {
          onTaken()
        }
      }
    })
  return (
    <Step number={1} title={`Add Strander to ${name}`}>
      <div className={styles.add}>
        <Button kind="primary" icon="open" isDisabled={extension.isPending} onPress={() => hand('open')}>
          {`Open in ${name}`}
        </Button>
      </div>
      <p className={styles.small}>Press Install there.{!isOn && ' This also lets AI apps on this Mac connect.'}</p>
      <p className={styles.small}>
        If nothing opens,{' '}
        <AriaButton className={styles.link} isDisabled={extension.isPending} onPress={() => hand('save')}>
          save the file
        </AriaButton>{' '}
        and drag it into its Settings, under Extensions.
      </p>
      {extension.error && <Banner>{errorWords(extension.error)}</Banner>}
    </Step>
  )
}
