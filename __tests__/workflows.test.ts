import { load } from 'js-yaml'
import { describe, expect, it } from 'vitest'

const sources = import.meta.glob<string>('../.github/workflows/*.{yml,yaml}', {
  query: '?raw',
  import: 'default',
  eager: true
})
const workflows = Object.entries(sources).map(([file, source]) => ({
  file,
  source
}))

describe('the workflows', () => {
  it('should be found', () => {
    expect(workflows).not.toHaveLength(0)
  })

  it.each(workflows)('should pin every action of $file to a commit, with its tag in a comment', ({ source }) => {
    const uses = source.split('\n').filter((line) => /^\s*(- )?uses:/.test(line))

    for (const line of uses) {
      expect(line).toMatch(/uses: [\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\S+$/)
    }
  })

  it.each(workflows)('should install exactly what the lockfile says in $file', ({ source }) => {
    const installs = source.split('\n').filter((line) => /\bpnpm (i|install)\b/.test(line))

    for (const line of installs) {
      expect(line).toMatch(/pnpm install --frozen-lockfile$/)
    }
  })

  it.each(workflows)('should let $file write nothing but a release', ({ file, source }) => {
    const workflow = load(source) as {
      permissions?: unknown
      jobs: Record<string, { permissions?: unknown }>
    }
    const wider = Object.entries(workflow.jobs).filter(([, job]) => job.permissions !== undefined)

    expect(workflow.permissions).toEqual({ contents: 'read' })
    expect(Object.fromEntries(wider.map(([name, job]) => [name, job.permissions]))).toEqual(
      file.endsWith('/release.yml')
        ? {
            'release-please': { contents: 'write', issues: 'write', 'pull-requests': 'write' },
            publish: { contents: 'write' }
          }
        : {}
    )
  })

  // The key makes an installed Strander take an update. It is in one step, which runs Tauri's own tool and nothing else, and in an
  // environment that GitHub opens to main alone.
  it.each(workflows)(
    'should give $file no secret but the key of the updates, where it signs one',
    ({ file, source }) => {
      const { jobs } = load(source) as { jobs: Record<string, { environment?: string; steps?: { run?: string }[] }> }
      const has = (part: unknown) => /\bsecrets\b/i.test(JSON.stringify(part))
      const steps = Object.entries(jobs).flatMap(([name, { steps = [] }]) =>
        steps.filter(has).map(({ run }) => ({ name, environment: jobs[name]?.environment, run }))
      )

      expect(steps).toEqual(
        file.endsWith('/release.yml')
          ? [{ name: 'sign', environment: 'release', run: expect.stringMatching(/^pnpm tauri signer sign [^\n;&|]*$/) }]
          : []
      )
      expect(source.match(/\bsecrets\./g) ?? []).toHaveLength(steps.length * 2)
    }
  )

  // What can write must not run what the lockfiles bring in.
  it('should run no code of the repository where a release can be written', () => {
    const release = workflows.find(({ file }) => file.endsWith('/release.yml'))
    const { jobs } = load(release?.source ?? '') as { jobs: Record<string, { steps: { uses?: string }[] }> }

    for (const name of ['release-please', 'publish']) {
      expect(jobs[name]?.steps.some(({ uses }) => uses?.startsWith('actions/checkout'))).toBe(false)
    }
  })
})
