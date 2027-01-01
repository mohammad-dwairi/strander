import type { FC } from 'react'

import { listWords } from '@app/contents'
import { StatusBar } from '@app/status-bar'
import { RunningPrograms } from '@features/terminal'
import { codebaseName } from '@records/codebase'
import { pathTo } from '@records/folder'
import { useFrameModel } from '../model'

/** The bar at the bottom: the way to what is on screen, and whether it is saved. */
export const WindowStatus: FC = () => {
  const { state, onScreen } = useFrameModel()
  const { workspace, places, records, code, now, writings, codeFiles, ticketWritings, instructionWritings, terminals } =
    state
  const { list, own, ofProject, folderList } = records
  const { item, listed, file, tracker, question, pull, linked } = onScreen.sides.used
  return (
    <StatusBar
      workspace={workspace}
      projects={list}
      items={[...(own.data ?? []), ...(ofProject.data ?? [])]}
      item={item}
      within={
        item?.kind === 'scratch'
          ? [listWords('scratch').many]
          : pathTo(folderList, item?.folderId).map(({ name }) => name)
      }
      list={listed && listWords(listed).many}
      way={
        file
          ? [codebaseName(code.codebaseOf(places.itemId!)!), ...file.path.split('/')]
          : (tracker.way ?? question.way ?? pull.way ?? linked.way ?? onScreen.agents.viewOf(places.itemId).way)
      }
      writings={writings}
      codeFiles={codeFiles}
      ticketWritings={ticketWritings}
      instructionWritings={instructionWritings}
      running={<RunningPrograms terminals={terminals} />}
      now={now}
    />
  )
}
