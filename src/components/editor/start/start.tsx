import type { Command, EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon, type IconName } from '@components/controls'
import { turnInto } from '../commands'
import { chooseLink } from '../links'
import { nodes } from '../schema'
import styles from './start.module.css'
import { startWith, templates } from './templates'

export interface StartProps {
  readonly view: EditorView
  readonly state: EditorState
  /** Whether its links can lead to what is in Strander. */
  readonly hasLive: boolean
  readonly run: (command: Command) => void
}

/** What a text can start with, for as long as nothing is written in it. */
export const Start: FC<StartProps> = ({ view, state: { doc }, hasLive, run }) => {
  const isEmpty = doc.childCount === 1 && doc.firstChild!.type === nodes.paragraph && doc.firstChild!.content.size === 0
  if (!isEmpty) {
    return null
  }
  const others: readonly Other[] = [
    {
      icon: 'table',
      name: 'Table',
      says: 'Rows and columns, also from a paste',
      onPress: () => run(turnInto.table)
    },
    ...(hasLive
      ? [
          {
            icon: 'link',
            name: 'Something of Strander',
            says: 'A tracker, a ticket or code, always as it is now',
            onPress: () => void chooseLink(view)
          } as const
        ]
      : []),
    { icon: 'uml', name: 'Diagram', says: 'Written as text, drawn for you', onPress: () => run(turnInto.diagram) }
  ]
  return (
    <section aria-label="Start" className={styles.start}>
      <h2 className={styles.heading}>Start from a template</h2>
      <div className={styles.templates}>
        {templates.map((template) => (
          <Button key={template.name} className={styles.template} onPress={() => run(startWith(template))}>
            <span className={styles.name}>{template.name}</span>
            <span className={styles.says}>{template.says}</span>
          </Button>
        ))}
      </div>
      <h2 className={styles.heading}>Or add</h2>
      {others.map(({ icon, name, says, onPress }) => (
        <Button key={name} className={styles.other} onPress={onPress}>
          <Icon name={icon} />
          <span className={styles.name}>{name}</span>
          <span className={styles.says}>{says}</span>
        </Button>
      ))}
      <p className={styles.end}>Gone with your first letter.</p>
    </section>
  )
}

interface Other {
  readonly icon: IconName
  readonly name: string
  readonly says: string
  readonly onPress: () => void
}
