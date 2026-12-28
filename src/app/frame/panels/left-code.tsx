import type { FC } from 'react'

import { CodePanel } from '@features/code'
import { useFrameModel } from '../model/frame-model'

/** The files of the codebase that is open in the project on screen. */
export const LeftCode: FC = () => {
  const { state, onScreen, ways } = useFrameModel()
  const { workspace, records, code, codeAsks, codeFiles, panels, tasks, asks } = state
  const { codebases, codebase } = code
  const { project } = records
  const { file } = onScreen.sides.used
  return (
    project && (
      <CodePanel
        key={project.id}
        workspaceId={workspace.id}
        projectId={project.id}
        codebases={codebases.data}
        error={codebases.error}
        onRetry={() => void codebases.refetch()}
        codebase={codebase}
        onCodebase={code.open}
        onOpenWindow={(codebaseId) => tasks.openWindow({ codebaseId })}
        openPath={file?.codebaseId === codebase?.id && !file?.commit ? file?.path : undefined}
        onOpen={ways.openFile}
        onCreate={codeAsks.setNewCode}
        onRename={codeAsks.setRenamed}
        onDelete={codeAsks.setDeleted}
        newEntry={codeAsks.newEntry}
        isAsking={codeAsks.renamed !== undefined || codeAsks.deleted !== undefined}
        openFolders={codeAsks.openFolders}
        onOpenFolders={codeAsks.changeFolders}
        onLink={() => asks.setDialog('link-codebase')}
        onUnlink={({ id }) => codeAsks.setUnlinkedId(id)}
        files={codeFiles}
        onCommit={() => panels.showLeft('commit')}
        onFind={() => ways.search('lines')}
        pulls={onScreen.pulls.offer}
        onHide={() => panels.showLeft()}
      />
    )
  )
}
