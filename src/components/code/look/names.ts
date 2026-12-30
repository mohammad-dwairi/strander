import type { syntaxTree } from '@codemirror/language'

import styles from './colours.module.css'

type Tree = ReturnType<typeof syntaxTree>
type SyntaxNode = Tree['topNode']
type Found = Parameters<Parameters<Tree['iterate']>[0]['enter']>[0]

/** A name whose colour the grammar does not know by itself. */
export interface Name {
  readonly from: number
  readonly to: number
  readonly className: string
}

/** What a name is given in `const name = …` when it is a function. */
const FUNCTIONS = /^(ArrowFunction|FunctionExpression)$/

/** The function that is called there, when it is called by its name alone. */
const calledBy = (call: SyntaxNode) => (call.firstChild?.name === 'VariableName' ? call.firstChild : undefined)

const isGivenFunction = (name: SyntaxNode) => {
  let next = name.nextSibling
  while (next && next.name !== 'Equals' && next.name !== ',') {
    next = next.nextSibling
  }
  return next?.name === 'Equals' && FUNCTIONS.test(next.nextSibling?.name ?? '')
}

/** Reads the names of the functions of a file: those that are called, and those that are given a function. */
export const functionsIn = (tree: Tree, textAt: (from: number, to: number) => string): ReadonlySet<string> => {
  const found = new Set<string>()
  tree.iterate({
    enter: (ref) => {
      const name =
        ref.name === 'CallExpression'
          ? calledBy(ref.node)
          : ref.name === 'VariableDefinition' && isGivenFunction(ref.node)
            ? ref.node
            : undefined
      if (name) {
        found.add(textAt(name.from, name.to))
      }
    }
  })
  return found
}

/** Whether a name is that of a decorator, as `kept` in `@kept(5)` and `cache` in `@cache.kept`, and not one of what it is given. */
const isDecorator = ({ parent }: SyntaxNode) => {
  let around = parent
  while (around && /^(CallExpression|MemberExpression)$/.test(around.name)) {
    around = around.parent
  }
  return around?.name === 'Decorator'
}

/** Whether the name of a variable stands for a field too, as in `{ total }`, where only the variable has a colour. */
const isShort = ({ parent, nextSibling }: SyntaxNode) => parent?.name === 'Property' && !nextSibling

const classOf = (ref: Found, isFunction: () => boolean) => {
  switch (ref.name) {
    case 'InterpolationStart':
    case 'InterpolationEnd':
      return styles.escape
    case 'PropertyDefinition':
      return isShort(ref.node) ? styles.plain : undefined
    case 'VariableName':
      return isDecorator(ref.node) ? styles.annotation : isFunction() ? styles.function : undefined
    case 'VariableDefinition':
      return isFunction() ? styles.function : undefined
    default:
      return undefined
  }
}

/** The names between two places that have another colour than the grammar gives them, in their order. */
export const namesIn = (
  tree: Tree,
  textAt: (from: number, to: number) => string,
  functions: ReadonlySet<string>,
  from = 0,
  to = tree.length
): readonly Name[] => {
  const names: Name[] = []
  tree.iterate({
    from,
    to,
    enter: (ref) => {
      const className = classOf(ref, () => functions.has(textAt(ref.from, ref.to)))
      if (className) {
        names.push({ from: ref.from, to: ref.to, className })
      }
    }
  })
  return names
}
