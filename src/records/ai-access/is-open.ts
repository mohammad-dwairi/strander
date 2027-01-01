import type { AiAccess } from '@ipc/types/ai-access'

/** Whether AI apps can use this project, or without one what belongs to none. What is not known yet counts as closed. */
export const isOpenToAi = (access: AiAccess | undefined, workspaceId: string, projectId: string | null) =>
  access?.places.some((place) => place.isOpen && place.workspaceId === workspaceId && place.projectId === projectId) ??
  false
