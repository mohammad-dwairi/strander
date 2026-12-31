export {
  type Aimed,
  fileAddress,
  type FileLinks,
  FileLinksContext,
  fileOf,
  type FileState,
  type Lead,
  type LinesAt,
  linesAt,
  nameOfFile,
  noteOf,
  type PointedLink,
  withLines
} from './file-links'
export {
  type ChosenLink,
  type Form,
  formOf,
  isLive,
  isOwn,
  isPart,
  type Live,
  LiveContext,
  type LiveControls,
  type LivePart,
  OpenWebContext,
  shownAs,
  type Told,
  type WebForm
} from './live'
export { noteOfRecord, recordAddress, recordAt, type RecordKind } from './record-links'
export { noteOfAddress, noteOfWeb, ownWords, typedAddress, webAddress } from './web-address'
