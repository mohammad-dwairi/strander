export const clients = [
  { id: 'claude', name: 'Claude Code' },
  { id: 'codex', name: 'Codex' },
  { id: 'other', name: 'Another app' }
] as const

export type Client = (typeof clients)[number]['id']
