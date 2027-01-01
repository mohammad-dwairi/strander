import type { QuestionsOfProject } from '@ipc/types/questions-of-project'

export const keyOf = ({ workspaceId, projectId }: QuestionsOfProject) => ['questions', workspaceId, projectId]
