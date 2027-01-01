import { call } from './core'

interface NewProject {
  readonly workspaceId: string
  /** The name of the workspace. */
  readonly workspace: string
  readonly projectId: string
  /** The name of the project. */
  readonly name?: string
}

/** Creates a workspace with a project in it. */
export const createProject = async ({ workspaceId, workspace, projectId, name = 'Checkout speed' }: NewProject) => {
  await call('create_workspace', { id: workspaceId, name: workspace })
  await call('create_project', {
    workspaceId,
    id: projectId,
    details: { name, description: '', instructions: '' },
    colour: 'blue',
    isOpenToAi: true
  })
}
