import type { FC } from 'react'

import { Icon } from '@components/controls'
import styles from './folder-advice.module.css'

/** Where to start an AI app. It is only advice: Strander makes no such folder and knows of none. */
export const FolderAdvice: FC = () => (
  <section aria-label="Where to start your agents" className={styles.advice}>
    <Icon name="folder" />
    <div>
      <p className={styles.title}>We recommend a folder for each project’s agents</p>
      <p>
        Put it wherever you like, with the scripts, tools and context they need. Strander works from any folder, and
        your documents, tickets and decisions stay in Strander.
      </p>
    </div>
  </section>
)
