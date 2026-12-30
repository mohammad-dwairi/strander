import { expect, it } from 'vitest'

import { watchAdding } from '../adding'

const bytes = (text: string) => new TextEncoder().encode(text)

it.each([
  ['Claude Code', 'Added stdio MCP server strander with command: /x/strander-mcp  to user config'],
  ['Codex', "Added global MCP server 'strander'."],
  ['one that had it', '\u001b[31mMCP server strander already exists in user config\u001b[39m']
])('should know when an app has it: %s', (_, words) => {
  const isAdded = watchAdding()

  expect(isAdded(bytes('$ claude mcp add --scope user strander -- /x/strander-mcp\r\n'))).toBe(false)
  // What a program says comes in parts.
  expect(isAdded(bytes(words.slice(0, 9)))).toBe(false)
  expect(isAdded(bytes(words.slice(9)))).toBe(true)
})

it('should not take a failure for it', () => {
  const isAdded = watchAdding()

  expect(isAdded(bytes('zsh: command not found: claude\r\n$ '))).toBe(false)
  expect(isAdded(bytes('Failed to add the MCP server'))).toBe(false)
})
