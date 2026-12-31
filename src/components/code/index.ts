export { ChangePopover } from './change-popover'
export { type DiffNote, type DiffNotes, type DiffRollback, DiffView } from './diff'
export {
  type Blamed,
  type BlamedLine,
  type ChosenLines,
  type CodeEditor,
  type CodeMenu,
  type CodeText,
  CodeView,
  createCodeEditor,
  type Point,
  type ShownChange
} from './editor'
export { GuidedCode, type StepSign } from './guided'
export { afterClosing, TextItems } from './menu'
export type { CodePlace, LineRange } from './place'
export { CodePreview, findLines, followLines, type Found, linesOf, type ShownLine } from './preview'
export { type ColouredWord, hasColours, readLanguage, wordsOf } from './words'
