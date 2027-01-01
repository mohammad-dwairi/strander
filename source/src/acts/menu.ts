/** The menu says which part of the page is in the middle of the window. */
export const startMenu = () => {
  const links = new Map(
    [...document.querySelectorAll<HTMLAnchorElement>('.bar nav a')].map((link) => [link.hash.slice(1), link])
  )
  const watch = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const link = links.get(target.id)
        if (isIntersecting) {
          link?.setAttribute('aria-current', 'true')
        } else {
          link?.removeAttribute('aria-current')
        }
      }
    },
    { rootMargin: '-50% 0px' }
  )
  for (const id of links.keys()) {
    const part = document.getElementById(id)
    if (part) {
      watch.observe(part)
    }
  }
}
