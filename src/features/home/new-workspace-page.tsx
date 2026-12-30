import type { FC } from 'react'

import { Icon } from '@components/controls'
import { StartCard, Starts } from '@components/nothing'
import { KindIcon } from '@records/item'
import { type PartId, partNames, partWords } from '@records/workspace'
import { Ghost } from './board'
import cards from './cards/cards.module.css'
import type { HomeProps } from './home'
import styles from './home.module.css'

type NewWorkspacePageProps = Pick<HomeProps, 'workspace' | 'onCreateProject' | 'onWrite' | 'onAnnounce'>

const later: readonly PartId[] = ['needs', 'finished', 'activity']

/** What the page of a workspace has while nothing is in it: what to begin with, and what comes there by itself. */
export const NewWorkspacePage: FC<NewWorkspacePageProps> = ({ workspace: { name }, ...props }) => (
  <>
    <Starts>
      <StartCard
        picture="project"
        icon={<Icon name="project" />}
        name="Create the first project"
        onPress={props.onCreateProject}
      >
        Its strand takes the color that you choose, here and in the tray.
      </StartCard>
      <StartCard
        picture="document"
        icon={<KindIcon kind="document" />}
        name={`Write something for all of ${name}`}
        onPress={props.onWrite}
      >
        A document that belongs to no single project.
      </StartCard>
      <StartCard
        picture="note"
        icon={<Icon name="announcement" />}
        name="Announce something"
        onPress={props.onAnnounce}
      >
        It stands at the top of this page until you take it away.
      </StartCard>
    </Starts>
    <section className={styles.later}>
      <h2>What comes here by itself</h2>
      <ul className={cards.starts}>
        {later.map((part) => (
          <li key={part}>
            <Ghost part={part} />
            <h3>{partNames[part]}</h3>
            <p>{partWords[part]}</p>
          </li>
        ))}
      </ul>
    </section>
  </>
)
