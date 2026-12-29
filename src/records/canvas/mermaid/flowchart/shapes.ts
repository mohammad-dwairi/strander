import type { Shape } from '@ipc/types/shape'

/** The brackets around the words of a part, the longest first, and the shape that they mean. */
export const brackets: readonly (readonly [string, string, Shape])[] = [
  ['(((', ')))', 'circle'],
  ['((', '))', 'circle'],
  ['([', '])', 'terminal'],
  ['[(', ')]', 'database'],
  ['[[', ']]', 'process'],
  ['[/', '/]', 'data'],
  ['[/', '\\]', 'data'],
  ['[\\', '\\]', 'data'],
  ['[\\', '/]', 'data'],
  ['{{', '}}', 'process'],
  ['(', ')', 'process'],
  ['[', ']', 'process'],
  ['{', '}', 'decision'],
  ['>', ']', 'process']
]

/** The names of shapes that Mermaid has beside the brackets. */
export const named: Readonly<Record<string, Shape>> = {
  cyl: 'database',
  cylinder: 'database',
  database: 'database',
  db: 'database',
  diam: 'decision',
  diamond: 'decision',
  decision: 'decision',
  question: 'decision',
  stadium: 'terminal',
  terminal: 'terminal',
  pill: 'terminal',
  'lean-r': 'data',
  'lean-l': 'data',
  'in-out': 'data',
  'out-in': 'data',
  circle: 'circle',
  circ: 'circle',
  'sm-circ': 'start',
  start: 'start',
  'fr-circ': 'end',
  'framed-circle': 'end',
  stop: 'end',
  fork: 'fork',
  join: 'fork',
  comment: 'note',
  doc: 'note',
  document: 'note'
}
