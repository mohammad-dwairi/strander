import { find } from '../scroll/timeline'

const ADDRESS = 'https://mohammad-dwairi.github.io/strander/'

/** Strander runs on a Mac alone, so a phone sends the address of this page there: by AirDrop, a message or whatever it has. */
export const startSending = (page: HTMLElement) => {
  const sent = find('.sent', page)
  let timer = 0
  const say = (words: string) => {
    sent.textContent = words
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      sent.textContent = ''
    }, 5000)
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ADDRESS)
      say('The link is copied. Open it on your Mac.')
    } catch {
      say(`Open ${ADDRESS.replace('https://', '')} on your Mac.`)
    }
  }
  const send = async () => {
    // A browser without a sheet to share with does not have this.
    if (!('share' in navigator)) {
      await copy()
      return
    }
    try {
      await navigator.share({ title: 'Strander', text: 'One home for your work, whichever AI you use.', url: ADDRESS })
    } catch (reason) {
      // Nothing is wrong when the person closes the sheet.
      if (!(reason instanceof DOMException && reason.name === 'AbortError')) {
        await copy()
      }
    }
  }
  page.querySelectorAll('[data-send]').forEach((button) => {
    button.addEventListener('click', () => void send())
  })

  /** The button at the bottom of the window is there for as long as none of the page is. */
  const dock = find('.dock', page)
  const inSight = new Set<Element>()
  const watch = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) {
        inSight.add(target)
      } else {
        inSight.delete(target)
      }
    }
    dock.toggleAttribute('data-away', inSight.size > 0)
  })
  watch.observe(find('.greets', page))
  watch.observe(find('.act.last .hold', page))
  watch.observe(find('footer', page))
}
