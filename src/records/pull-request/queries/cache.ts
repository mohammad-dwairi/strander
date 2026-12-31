import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'

/** How often GitHub is asked again while it is on screen, in milliseconds. It answers each person only so often. */
export const AGAIN = 60_000

/** Everything that was asked of GitHub for a codebase. */
export const ofCodebase = (codebaseId: string) => ['github', codebaseId]

/** A review is a record, which is read again once an app wrote in it. */
export const reviewKey = ({ id }: CodebaseOfProject, number: number) => ['review', id, number]

export const viewedKey = (codebaseId: string, number: number) => [...ofCodebase(codebaseId), 'viewed', number]

export const startKey = (codebaseId: string) => [...ofCodebase(codebaseId), 'start']
