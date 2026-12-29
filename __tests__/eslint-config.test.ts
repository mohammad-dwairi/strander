// @vitest-environment node
import { ESLint } from 'eslint'
import { beforeAll, describe, expect, it } from 'vitest'

const eslint = new ESLint()

/** The rules that `code` breaks in the place of the file `path`, which has to be there for the rules that read types. */
const broken = async (path: string, code: string) => {
  const [result] = await eslint.lintText(code, { filePath: path })
  return result.messages.map((message) => message.ruleId)
}

const imports = 'no-restricted-imports'

const COMPONENT = 'src/components/controls/icon/icon.tsx'

const QUERY = 'src/records/project/queries/use-projects.ts'

const RECORD = 'src/records/project/index.ts'

const VIEW = 'src/features/projects/index.ts'

const FRAME = 'src/app/start/app.tsx'

const COMMANDS = 'src/ipc/commands.ts'

// The first text waits for every plugin and for the types of the whole page, which takes a slow machine long.
beforeAll(() => broken(FRAME, ''), 60_000)

describe('the import rules', () => {
  it.each([
    [COMPONENT, '@records/project'],
    [COMPONENT, '@features/projects'],
    [COMPONENT, '@ipc/commands'],
    [COMPONENT, '@tanstack/react-query'],
    [RECORD, '@features/projects'],
    [RECORD, '@ipc/commands'],
    [RECORD, '@tanstack/react-query'],
    [QUERY, '@tauri-apps/api/core'],
    [QUERY, '@app/start'],
    [VIEW, '@ipc/commands'],
    [VIEW, '@app/start'],
    [VIEW, '@records/project/queries'],
    [VIEW, '../../../ipc/commands'],
    [FRAME, '@tauri-apps/api/core'],
    [FRAME, '@features/projects/dialogs'],
    [COMMANDS, '@tauri-apps/api/event'],
    [COMMANDS, '@app/start']
  ])('should refuse in %s an import of %s', async (path, source) => {
    expect(await broken(path, `import '${source}'\n`)).toContain(imports)
  })

  it.each([
    [QUERY, '@ipc/commands'],
    [QUERY, '@tanstack/react-query'],
    [VIEW, '@ipc/types/project'],
    [VIEW, '@records/project'],
    [VIEW, '@components/controls'],
    [FRAME, '@features/projects'],
    [COMMANDS, '@tauri-apps/api/core']
  ])('should allow in %s an import of %s', async (path, source) => {
    expect(await broken(path, `import '${source}'\n`)).toEqual([])
  })

  it('should refuse a dynamic import and raw HTML', async () => {
    const syntax = 'no-restricted-syntax'

    expect(await broken(FRAME, `void import('x')\n`)).toContain(syntax)
    expect(await broken(FRAME, `export const a = <p dangerouslySetInnerHTML={{ __html: '' }} />\n`)).toContain(syntax)
  })
})
