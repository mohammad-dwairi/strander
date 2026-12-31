export const stateKey = (codebaseId?: string) => ['git-state', codebaseId ?? '']

export const branchesKey = (codebaseId: string) => ['git-branches', codebaseId]

export const commitsKey = (codebaseId: string) => ['git-commits', codebaseId]

export const worktreeKey = (codebaseId: string) => ['git-worktree', codebaseId]
