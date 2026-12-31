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
import { NewItemMenu } from '../header'
import { type AllWhat, listAbout, type Listed, listWords } from './lists'

export interface AllOfProps {
  readonly what: AllWhat
  /** What the core gave, or nothing until it did. */
  readonly projects?: readonly Project[]
  readonly items?: readonly ItemSummary[]
  /** The folders that the items are in, which are named beside them. */
  readonly folders: readonly Folder[]
  readonly now: Date
  /** What cannot be created now. */
  readonly blocked: readonly Listed[]
  /** Whether it is of a project, which alone has tours. */
  readonly isInProject: boolean
  readonly onOpenProject: (id: string) => void
  readonly onOpenItem: (id: string) => void
  readonly onCreate: (what: Listed) => void
}

const byName = new Intl.Collator(undefined, { numeric: true })

/** The page with every project by its name, or with every item in what is open or those of a kind, the last changed first. */
export const AllOf: FC<AllOfProps> = ({
  what,
  projects,
  items,
  folders,
  now,
  blocked,
  isInProject,
  onOpenProject,
  onOpenItem,
  onCreate
}) => {
  const isOfProjects = what === 'project'
  if (!(isOfProjects ? projects : items)) {
    return null
  }
  const { one, many } = listWords(what)
  // Of every kind there is none yet, and a document is what most begin with.
  const created = what === 'item' ? 'document' : what
  const createWords = `New ${created === 'project' ? one : newWords(created)}`
  const rows = isOfProjects
    ? projects!
        .toSorted((a, b) => byName.compare(a.details.name, b.details.name))
        .map(({ id, colour, details: { name, description } }) => ({
          id,
          name,
          icon: <Mark name={name} colour={colour} size={32} />,
          about: description
        }))
    : latest(items!.filter(({ kind }) => (what === 'item' ? kind !== 'scratch' : kind === what))).map(
        ({ id, kind, title, updatedAt, folderId }) => ({
          id,
          name: title,
          icon: <KindIcon kind={kind} />,
          end: [pathWords(folders, folderId), momentWords(updatedAt, now)].filter(Boolean).join(' · ')
        })
      )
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
          action={{ name: createWords, onPress: () => onCreate(created) }}
        >
          {listAbout(what)}
        </Nothing>
      }
      noMatch={`No ${one} has that name.`}
      action={
        what === 'item' ? (
          <NewItemMenu
            trigger={<Button icon="plus">New item</Button>}
            blocked={blocked}
            isInProject={isInProject}
            onCreate={onCreate}
          />
        ) : (
          <Button icon="plus" onPress={() => onCreate(created)}>
            {createWords}
          </Button>
        )
      }
      onOpen={isOfProjects ? onOpenProject : onOpenItem}
    />
  )
}
