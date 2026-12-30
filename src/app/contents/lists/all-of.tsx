import type { FC } from 'react'

import { Button } from '@components/controls'
import { ListPage } from '@components/lists'
import { Nothing, OutlineRow } from '@components/nothing'
import type { Folder } from '@ipc/types/folder'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { Project } from '@ipc/types/project'
import { pathWords } from '@records/folder'
import { KindIcon, latest, newWords } from '@records/item'
import { Mark } from '@records/project'
import { momentWords } from '@records/words'
import { listAbout, type Listed, listWords } from './lists'

export interface AllOfProps {
  readonly what: Listed
  /** What the core gave, or nothing until it did. */
  readonly projects?: readonly Project[]
  readonly items?: readonly ItemSummary[]
  /** The folders that the items are in, which are named beside them. */
  readonly folders: readonly Folder[]
  readonly now: Date
  readonly onOpenProject: (id: string) => void
  readonly onOpenItem: (id: string) => void
  readonly onCreate: (what: Listed) => void
}

const byName = new Intl.Collator(undefined, { numeric: true })

/** The page with every project by its name, or with every item of a kind in what is open, the last changed first. */
export const AllOf: FC<AllOfProps> = ({ what, projects, items, folders, now, onOpenProject, onOpenItem, onCreate }) => {
  const isOfProjects = what === 'project'
  if (!(isOfProjects ? projects : items)) {
    return null
  }
  const { one, many } = listWords(what)
  const createWords = `New ${isOfProjects ? one : newWords(what)}`
  const rows = isOfProjects
    ? projects!
        .toSorted((a, b) => byName.compare(a.details.name, b.details.name))
        .map(({ id, colour, details: { name, description } }) => ({
          id,
          name,
          icon: <Mark name={name} colour={colour} size="large" />,
          about: description
        }))
    : latest(items!.filter(({ kind }) => kind === what)).map(({ id, title, updatedAt, folderId }) => ({
        id,
        name: title,
        icon: <KindIcon kind={what} />,
        end: [pathWords(folders, folderId), momentWords(updatedAt, now)].filter(Boolean).join(' · ')
      }))
  return (
    <ListPage
      title={many}
      rows={rows}
      isTall={isOfProjects}
      find="Find by name"
      empty={
        <Nothing
          isPage
          outline={
            <>
              <OutlineRow width="44%" />
              <OutlineRow width="58%" />
              <OutlineRow width="36%" />
            </>
          }
          title={`No ${many.toLowerCase()} yet`}
          action={{ name: createWords, onPress: () => onCreate(what) }}
        >
          {listAbout(what)}
        </Nothing>
      }
      noMatch={`No ${one} has that name.`}
      action={
        <Button icon="plus" onPress={() => onCreate(what)}>
          {createWords}
        </Button>
      }
      onOpen={isOfProjects ? onOpenProject : onOpenItem}
    />
  )
}
