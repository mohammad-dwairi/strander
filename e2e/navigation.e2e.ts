import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { browser, expect } from '@wdio/globals'

describe('the navigation lock of the built app', () => {
  // Stands for the web and answers every request, so that only the lock keeps the window from going there.
  const requests: string[] = []
  const web = createServer((request, response) => {
    requests.push(request.url ?? '')
    response.setHeader('Content-Type', 'text/html')
    response.end('<h1>The web</h1>')
  })

  before(async () => {
    await new Promise<void>((resolve) => web.listen(0, '127.0.0.1', resolve))
    await browser.switchToWindow('main')
  })

  after(() => web.close())

  for (const way of ['location', 'link', 'form'] as const) {
    it(`should keep the window on the app's page when a ${way} leads to a web address`, async () => {
      const { port } = web.address() as AddressInfo
      await browser.execute(
        (way, url) => {
          if (way === 'location') {
            location.href = url
            return
          }
          const element = document.createElement(way === 'link' ? 'a' : way)
          element.setAttribute(way === 'link' ? 'href' : 'action', url)
          document.body.append(element)
          if (element instanceof HTMLFormElement) {
            element.submit()
          } else {
            element.click()
          }
          element.remove()
        },
        way,
        `http://127.0.0.1:${port}/${way}`
      )
      await browser.pause(500)

      expect(await browser.getUrl()).toMatch(/^tauri:\/\/localhost\//)
      expect(requests).toEqual([])
    })
  }
})
