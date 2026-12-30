// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

import { checkSignature, databaseIn, notesOf } from '../scripts/latest-json.ts'

const { plugins } = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8')) as {
  plugins: { updater: { pubkey: string; endpoints: string[]; requireSignedVersion: boolean } }
}

const encode = (...lines: string[]) => Buffer.from(`${lines.join('\n')}\n`).toString('base64')

/** A file of minisign with a key of 8 bytes. */
const signed = (key: string, version: string) =>
  encode(
    'untrusted comment: signature from tauri secret key',
    Buffer.from(`ED${key}${'s'.repeat(64)}`).toString('base64'),
    `trusted comment: timestamp:1798668917\tfile:Strander.app.tar.gz\tversion:${version}`,
    'x'
  )

const publicKey = encode(
  'untrusted comment: minisign public key',
  Buffer.from(`Edour-keyp${'p'.repeat(32)}`).toString('base64')
)

it('should refuse to release what no installed Strander would take', () => {
  const check = (signature: string) => () => checkSignature(signature, publicKey, '0.7.0')

  expect(check(signed('our-keyp', '0.7.0'))).not.toThrow()
  expect(check(signed('her-keyp', '0.7.0'))).toThrow('another key')
  expect(check(signed('our-keyp', '0.7.00'))).toThrow('version 0.7.0')
  expect(check('')).toThrow('no key')
})

it('should give Strander the key of its owner, and take nothing without a signed version', () => {
  const [name, key = ''] = Buffer.from(plugins.updater.pubkey, 'base64').toString().split('\n')

  expect(name).toMatch(/^untrusted comment: minisign public key/)
  expect(Buffer.from(key, 'base64')).toHaveLength(42)
  expect(plugins.updater.requireSignedVersion).toBe(true)
  expect(plugins.updater.endpoints).toEqual([
    'https://github.com/mohammad-dwairi/strander/releases/latest/download/latest.json'
  ])
})

it('should find the version of the database', () => {
  const source = readFileSync('crates/core/src/records/database/opening.rs', 'utf8')

  expect(databaseIn(source)).toBeGreaterThan(0)
  expect(() => databaseIn('')).toThrow()
})

it('should tell what is new in one version, without the links to GitHub', () => {
  const link = 'https://github.com/mohammad-dwairi/strander'
  const changelog = `# Changelog

## [0.7.0](${link}/compare/v0.6.0...v0.7.0) (2026-12-31)


### Features

* check for updates ([#188](${link}/issues/188)) ([e8b52ff](${link}/commit/e8b52ff))
* open [the web](https://example.com) (at last)

## [0.6.0](${link}/compare/v0.5.0...v0.6.0) (2026-12-30)

* pins
`

  expect(notesOf(changelog, '0.7.0')).toBe('### Features\n\n* check for updates\n* open the web (at last)')
  expect(notesOf(changelog, '0.6.0')).toBe('* pins')
  expect(notesOf(changelog, '0.8.0')).toBe('')
})
