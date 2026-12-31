import { readFile } from 'node:fs/promises'
import { browser } from '@wdio/globals'

/** Where the build that is tested says that the person wants a copy. */
export const SAVED = '/tmp/strander-e2e-files/saved'

/** The text of a copy once all of it is there, to its `end`. A file can be read while the app still writes it. */
export const savedCopy = async (name: string, end: string) => {
  let text = ''
  await browser.waitUntil(async () => {
    text = await readFile(`${SAVED}/${name}`, 'utf8').catch(() => '')
    return text.endsWith(end)
  })
  return text
}

/** What a web page ends with. */
export const PAGE_END = '</html>\n'
