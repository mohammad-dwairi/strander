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

/** Why there is no more to see of a file, by its name. */
export const notShownWords = (name: string) => {
  const ending = name.slice(name.lastIndexOf('.') + 1).toLowerCase()
  const kind = Object.keys(KINDS).find((kind) => KINDS[kind].includes(ending))
  return `Strander doesn’t show ${kind ?? 'files like this one'}.`
}
