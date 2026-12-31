import type { CommandError } from '@ipc/types/command-error'
import { errorWords } from '@records/words'

/** What the person calls the kinds of files that are often in a folder, by their endings. */
const KINDS: Readonly<Record<string, readonly string[]>> = {
  PDFs: ['pdf'],
  videos: ['mov', 'mp4', 'm4v', 'avi', 'mkv', 'webm'],
  recordings: ['mp3', 'm4a', 'wav', 'aac', 'aiff', 'flac', 'ogg'],
  spreadsheets: ['xlsx', 'xls', 'numbers', 'ods'],
  presentations: ['pptx', 'ppt', 'key', 'odp'],
  archives: ['zip', 'gz', 'tgz', '7z', 'rar', 'tar'],
  'images of this kind': ['heic', 'heif', 'tif', 'tiff', 'bmp', 'psd', 'avif', 'ico', 'icns']
}

/** Why there is no more to see of a file, by its name, and by why it could not be read. */
export const notShownWords = (name: string, error?: CommandError) => {
  const ending = name.slice(name.lastIndexOf('.') + 1).toLowerCase()
  const kind = Object.keys(KINDS).find((kind) => KINDS[kind].includes(ending))
  // A text that is too long is of a kind that is shown otherwise.
  if (!kind && error?.code === 'code.too-large') {
    return errorWords(error)
  }
  return `Strander doesn’t show ${kind ?? 'files like this one'}.`
}
