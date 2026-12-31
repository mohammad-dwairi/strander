import { type FC, useState } from 'react'
import { Label, Radio, RadioGroup } from 'react-aria-components'

import { Icon } from '@components/controls'
import { TemplatePicture, templates, textOf } from '@components/editor'
import styles from './new-document.module.css'
import { NewForm } from './new-form'
import type { NewItemProps } from './new-item'

/** The start without a template. */
const EMPTY = 'Empty'

const starts = [{ name: EMPTY, says: 'Nothing but its name' }, ...templates]

/** Asks for a new document, and shows its page with what it starts with. */
export const NewDocument: FC<NewItemProps> = (props) => {
  const [start, setStart] = useState(EMPTY)
  const template = templates.find(({ name }) => name === start)
  return (
    <NewForm
      {...props}
      about="Text with headings, tables, and diagrams, and with live parts of your project."
      picture={(title) => <TemplatePicture title={title} template={template} />}
      contentOf={() => ({ kind: 'document', text: template ? textOf(template) : '', screens: 'headings' })}
    >
      <RadioGroup value={start} onChange={setStart} className={styles.group}>
        <Label className={styles.label}>Start with</Label>
        <div className={styles.starts}>
          {starts.map(({ name, says }) => (
            <Radio key={name} value={name} aria-label={name} className={styles.start}>
              <span className={styles.name}>{name}</span>
              <span className={styles.says}>{says}</span>
              <Icon name="check" />
            </Radio>
          ))}
        </div>
      </RadioGroup>
    </NewForm>
  )
}
