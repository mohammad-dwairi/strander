import { describe, expect, it } from 'vitest'

import { formOf, isLive, isPart, shownAs } from '../live'

const item = 'strander://item/0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f'

describe('a link that stays a link', () => {
  it.each([
    [item, `${item}?as=link`],
    [`${item}?show=open#top`, `${item}?show=open&as=link#top`],
    ['strander://code/shop/a.rs', 'strander://code/shop/a.rs?as=link']
  ])('should say so in %s, and be shown as a card again', (href, link) => {
    expect(isLive(href)).toBe(true)
    expect(shownAs(href, 'link')).toBe(link)
    expect(isLive(link)).toBe(false)
    expect(shownAs(link, 'link')).toBe(link)
    expect(shownAs(link, 'whole')).toBe(href)
  })

  it('should keep what else the address says', () => {
    expect(shownAs(`${item}?as=link&show=open`, 'whole')).toBe(`${item}?show=open`)
    expect(isLive(`${item}?alias=link`)).toBe(true)
  })

  it('should be a card in short, which is live too', () => {
    const card = shownAs(`${item}?as=link&show=open#top`, 'card')
    expect(card).toBe(`${item}?show=open&as=card#top`)
    expect([formOf(card), isLive(card)]).toEqual(['card', true])
    expect(formOf(`${item}?as=poster`)).toBe('whole')
  })

  it('should leave every other address as it is', () => {
    expect(shownAs('https://web.invalid/', 'link')).toBe('https://web.invalid/')
    expect(isLive('https://web.invalid/')).toBe(false)
  })

  it('should be drawn as a page of the web only with a form beside it', () => {
    expect(isPart({ href: 'https://web.invalid/' })).toBe(false)
    expect(isPart({ href: 'https://web.invalid/', as: 'card' })).toBe(true)
    expect(isPart({ href: 'https://a@web.invalid/', as: 'card' })).toBe(false)
    expect(isPart({ href: item })).toBe(true)
  })
})
