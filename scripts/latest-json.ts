// Writes what an installed Strander reads to learn of a newer version: `latest.json`, which each release has beside its app.
// Tauri's updater names the fields, but for `database`, which `src-tauri/src/updates/from_github.rs` reads.
//
//   node scripts/latest-json.ts <the archive of the app> > latest.json
//
// Beside the archive is its signature, `<archive>.sig`.
import { Buffer } from 'node:buffer'
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const RELEASES = 'https://github.com/mohammad-dwairi/strander/releases/download'

/** The key that made a file of minisign: 8 bytes after the 2 that name the kind of the signature. */
const keyIn = (file: string) => {
  const [, line = ''] = Buffer.from(file, 'base64').toString().split('\n')
  const key = Buffer.from(line, 'base64').subarray(2, 10)
  if (key.length < 8) {
    throw new Error('There is no key of the updater where one should be')
  }
  return key.toString('hex')
}

/** Refuses a signature that no installed Strander would take, before it is released. */
export const checkSignature = (signature: string, publicKey: string, version: string) => {
  if (keyIn(signature) !== keyIn(publicKey)) {
    throw new Error('The app was signed with another key than the one in tauri.conf.json')
  }
  const isOfVersion = Buffer.from(signature, 'base64')
    .toString()
    .split(/[\t\n]/)
    .includes(`version:${version}`)
  if (!isOfVersion) {
    throw new Error(`The signature does not say that the app is version ${version}`)
  }
}

/** What the changelog says of a version, without the links to GitHub, which a person who updates does not need. */
export const notesOf = (changelog: string, version: string) => {
  const [, ...sections] = `\n${changelog}`.split(/\n## /)
  const section = sections.find((one) => one.startsWith(`[${version}]`) || one.startsWith(`${version} `))
  const [, ...lines] = (section ?? '').split('\n')
  return lines
    .join('\n')
    .replace(/,? ?\(\[[^\]]*\]\([^)]*\)\)/g, '')
    .replace(/, closes(?: \[[^\]]*\]\([^)]*\))+/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** The version of the database that this Strander keeps. */
export const databaseIn = (source: string) => {
  const [, version] = /^pub const VERSION: i64 = (\d+);$/m.exec(source) ?? []
  if (!version) {
    throw new Error('The version of the database is not where it was')
  }
  return Number(version)
}

const read = (path: string) => readFileSync(path, 'utf8')

const write = (archive: string) => {
  const { version } = JSON.parse(read('package.json')) as { version: string }
  const { plugins } = JSON.parse(read('src-tauri/tauri.conf.json')) as { plugins: { updater: { pubkey: string } } }
  const signature = read(`${archive}.sig`).trim()
  checkSignature(signature, plugins.updater.pubkey, version)
  const latest = {
    version,
    notes: notesOf(read('CHANGELOG.md'), version),
    pub_date: new Date().toISOString(),
    database: databaseIn(read('crates/core/src/records/database/opening.rs')),
    platforms: {
      'darwin-aarch64': { signature, url: `${RELEASES}/v${version}/${basename(archive)}` }
    }
  }
  console.log(JSON.stringify(latest, null, 2))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , archive] = process.argv
  if (!archive) {
    throw new Error('Name the archive of the app')
  }
  write(archive)
}
