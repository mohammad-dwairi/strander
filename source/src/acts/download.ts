import { find } from '../scroll/timeline'

const REPOSITORY = 'mohammad-dwairi/strander'

interface Release {
  readonly tag_name: string
  readonly assets: readonly { readonly name: string; readonly size: number; readonly browser_download_url: string }[]
}

/** Asks before Strander is downloaded, and then says how it is opened the first time. */
export const startDownload = () => {
  const dialog = find<HTMLDialogElement>('dialog')
  const link = find<HTMLAnchorElement>('.get', dialog)
  const [version, size] = ['.version', '.size'].map((name) => find(name, dialog))
  let isAsked = false

  /** The page knows the version of the day on which it was built. This finds a newer one. */
  const findNewest = async () => {
    isAsked = true
    const answer = await fetch(`https://api.github.com/repos/${REPOSITORY}/releases/latest`)
    const release = (await answer.json()) as Release
    const file = release.assets.find(({ name }) => name.endsWith('.dmg'))
    if (file?.browser_download_url.startsWith(`https://github.com/${REPOSITORY}/releases/download/`)) {
      link.href = file.browser_download_url
      version.textContent = release.tag_name.replace(/^v/, '')
      size.textContent = `${Math.round(file.size / 1e6)} MB`
    }
  }

  document.querySelectorAll<HTMLAnchorElement>('[data-download]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault()
      dialog.dataset.state = 'asks'
      dialog.showModal()
      if (!isAsked) {
        findNewest().catch(() => {
          // Without an answer the version that the page knows stays.
        })
      }
    })
  })
  link.addEventListener('click', () => {
    dialog.dataset.state = 'gets'
    find('.done', dialog).focus()
  })
  dialog.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', () => {
      dialog.close()
    })
  })
  // A press beside it closes it too.
  dialog.addEventListener('click', ({ target }) => {
    if (target === dialog) {
      dialog.close()
    }
  })
}
