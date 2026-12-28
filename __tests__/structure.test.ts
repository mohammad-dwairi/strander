// @vitest-environment node
import { globSync, readFileSync } from 'node:fs'
import { posix } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

/** The layers of the page. Each imports only itself and those before it. */
const LAYERS = ['styles', 'ipc', 'components', 'records', 'features', 'app']

/** The ones whose folders have a front door each. */
const WITH_DOORS = ['components', 'records', 'features', 'app']

const all = globSync('src/**/*.*').map((path) => posix.relative('src', path.replaceAll('\\', '/')))

const isTest = (path: string) => path.includes('__tests__/') || path === 'test-setup.ts'

const code = all.filter((path) => /(?<!\.d)\.tsx?$/.test(path) && !isTest(path))

const files = new Set(all)

const textOf = (path: string) => readFileSync(posix.join('src', path), 'utf8')

const layerOf = (path: string) => path.split('/')[0]

/** The folder that a file belongs to, such as `components/controls`, which is used through its front door. */
const moduleOf = (path: string) => {
  const [layer, folder] = path.split('/')
  return WITH_DOORS.includes(layer) ? `${layer}/${folder}` : layer
}

interface Import {
  readonly from: string
  /** The file that it leads to. */
  readonly to: string
  /** Whether it was written with an alias. */
  readonly isAlias: boolean
  /** Whether nothing but types come by it, which leaves nothing of it when the page runs. */
  readonly isOfTypes: boolean
}

/** What a file imports out of `src`. */
const importsOf = (from: string): Import[] => {
  const source = ts.createSourceFile(from, textOf(from), ts.ScriptTarget.Latest)
  return source.statements.flatMap((statement) => {
    const isImport = ts.isImportDeclaration(statement)
    if (!isImport && !ts.isExportDeclaration(statement)) {
      return []
    }
    const written = statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)
    const name = written ? statement.moduleSpecifier.text.replace(/\?.*$/, '') : ''
    const isAlias = /^@(app|components|features|ipc|records|styles)\//.test(name)
    if (!isAlias && !name.startsWith('.')) {
      return []
    }
    const way = isAlias ? name.slice(1) : posix.join(posix.dirname(from), name)
    const to = [way, `${way}.ts`, `${way}.tsx`, `${way}/index.ts`].find((path) => files.has(path))
    if (to === undefined) {
      throw new Error(`${from} imports ${name}, which is not there.`)
    }
    const isTypeOnly = isImport
      ? statement.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword
      : statement.isTypeOnly
    const named = isImport ? statement.importClause?.namedBindings : statement.exportClause
    const elements = named && (ts.isNamedImports(named) || ts.isNamedExports(named)) ? [...named.elements] : undefined
    const isOfTypes =
      isTypeOnly ||
      (!(isImport && statement.importClause?.name) &&
        elements !== undefined &&
        elements.length > 0 &&
        elements.every((element) => element.isTypeOnly))
    return [{ from, to, isAlias, isOfTypes }]
  })
}

const imports = code.flatMap(importsOf)

const words = ({ from, to }: Import) => `${from} -> ${to}`

/** A way of imports that comes back to where it began, or nothing. */
const circleIn = (edges: readonly Import[]) => {
  const next = new Map<string, Import[]>()
  for (const edge of edges) {
    next.set(edge.from, [...(next.get(edge.from) ?? []), edge])
  }
  const done = new Set<string>()
  const follow = (path: string, way: readonly string[]): readonly string[] | undefined => {
    if (way.includes(path)) {
      return [...way.slice(way.indexOf(path)), path]
    }
    if (done.has(path)) {
      return undefined
    }
    for (const { to } of next.get(path) ?? []) {
      const circle = follow(to, [...way, path])
      if (circle) {
        return circle
      }
    }
    done.add(path)
    return undefined
  }
  for (const path of next.keys()) {
    const circle = follow(path, [])
    if (circle) {
      return circle
    }
  }
  return undefined
}

describe('the folders of the page', () => {
  it('should be in a layer that is known, and have a front door', () => {
    const inLayers = all.filter((path) => path.includes('/'))

    expect([...new Set(inLayers.map(layerOf))].toSorted()).toEqual(LAYERS.toSorted())
    expect(
      inLayers
        .filter((path) => WITH_DOORS.includes(layerOf(path)) && !path.includes('__tests__/'))
        .filter((path) => !files.has(`${moduleOf(path)}/index.ts`))
    ).toEqual([])
  })

  it('should have names of small letters, with their tests in `__tests__`', () => {
    const own = all.filter((path) => !path.startsWith('ipc/types/'))
    const names = own.flatMap((path) => path.split('/').slice(0, -1))

    expect(names.filter((name) => name !== '__tests__' && !/^[a-z\d]+(-[a-z\d]+)*$/.test(name))).toEqual([])
    expect(own.filter((path) => /\.test\.tsx?$/.test(path) && !isTest(path))).toEqual([])
  })
})

describe('the imports of the page', () => {
  it('should lead only to the same layer or to one below', () => {
    const isUp = ({ from, to }: Import) =>
      from.includes('/') && LAYERS.indexOf(layerOf(to)) > LAYERS.indexOf(layerOf(from))

    expect(imports.filter(isUp).map(words)).toEqual([])
  })

  it('should leave a folder by an alias to a front door, and stay in it by a relative way', () => {
    const isWrong = ({ from, to, isAlias }: Import) => {
      const isSame = moduleOf(from) === moduleOf(to)
      const isDoor = !WITH_DOORS.includes(layerOf(to)) || to === `${moduleOf(to)}/index.ts`
      return isAlias ? isSame || !isDoor : !isSame && from.includes('/')
    }

    expect(imports.filter(isWrong).map(words)).toEqual([])
  })

  it('should lead into each inner folder by its front door too, but for styles', () => {
    const isPast = ({ from, to, isAlias }: Import) => {
      const inner = posix
        .relative(posix.dirname(from), to)
        .replace(/^(\.\.\/)+/, '')
        .split('/')
        .slice(1)
      return (
        !isAlias &&
        layerOf(from) !== 'ipc' &&
        inner.length > 0 &&
        inner.join('/') !== 'index.ts' &&
        !to.endsWith('.css')
      )
    }

    expect(imports.filter(isPast).map(words)).toEqual([])
  })

  it('should go in no circle', () => {
    expect(circleIn(imports.filter(({ isOfTypes }) => !isOfTypes))).toBeUndefined()
  })
})

it('should have workers that need no window', () => {
  const running = imports.filter(({ isOfTypes }) => !isOfTypes)
  const isOfWindow = (path: string) =>
    /\.(tsx|css)$/.test(path) || /\b(window|document|localStorage)\./.test(textOf(path))
  // What a front door gives comes along as a whole, and one line of it that asks for the window stops the worker.
  const reached = new Set(code.filter((path) => path.endsWith('.worker.ts')))
  for (const path of reached) {
    running.filter(({ from }) => from === path).forEach(({ to }) => reached.add(to))
  }

  expect(reached.size).toBeGreaterThan(1)
  expect([...reached].filter(isOfWindow)).toEqual([])
})

it('should have one component in a file', () => {
  const isCrowded = (path: string) => (textOf(path).match(/^(export )?const \w+: FC\b/gm)?.length ?? 0) > 1

  expect(code.filter(isCrowded)).toEqual([])
})
