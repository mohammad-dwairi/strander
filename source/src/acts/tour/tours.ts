/** A step of a tour: what is said, and the lines of a file that it is about. The words in brackets lead to them. */
export interface Step {
  readonly title: string
  readonly text: string
  readonly file: string
  readonly lines: readonly [number, number]
}

export interface Tour {
  readonly title: string
  readonly text: string
  readonly size: string
  readonly steps: readonly Step[]
}

/** The files of the example. A line that begins with + or - was added or taken away. */
export const files: Readonly<Record<string, string>> = {
  'checkout/price.ts': `import { get, kept } from '../net'

/** What a basket costs. */
export const price = kept(60, async (basket) => {
  if (basket.total) {
    return basket.total
  }
  const answer = await get(\`/price/\${basket.id}\`)
  return answer.total
})`,
  'checkout/pay.ts': `import { price } from './price'

export const pay = async (basket, card) => {
  const total = await price(basket)
  const receipt = await card.charge(total)
  price.forget(basket.id)
  return receipt
}`,
  'routes.ts': `import { basket, checkout, home, order } from './pages'

/** Everything that a person can open. */
export const routes = {
  '/': home,
  '/basket': basket,
  '/pay': checkout,
  '/orders/:id': order
}`,
  'money.ts': `/** In cents, so that no rounding loses any. */
export type Money = number

export const show = (amount: Money) =>
  format.format(amount / 100)

export const add = (...amounts: Money[]) =>
  amounts.reduce((sum, one) => sum + one, 0)`,
  'checkout/pay.test.ts': `import { pay } from './pay'

test('a failed card keeps the basket', async () => {
  await pay(basket, brokenCard)
  const kept = await find(basket.id)
  expect(kept).toEqual(basket)
})`,
  'change:checkout/price.ts': ` /** What a basket costs. */
-export const price = async (basket) => {
-  log('asked again')
+export const price = kept(60, async (basket) => {
+  if (basket.total) {
+    return basket.total
+  }
   const answer = await get(\`/price/\${basket.id}\`)
   return answer.total
-}
+})`,
  'change:net/kept.ts': `+const answers = new Map()
+
+/** Keeps an answer for some minutes. */
+export const kept = (minutes, ask) => async (about) => {
+  const known = answers.get(about.id)
+  if (known && known.until > Date.now()) {
+    return known.value
+  }
+  const value = await ask(about)
+  answers.set(about.id, { value, until: soon(minutes) })
+  return value
+}`
}

export const tours: readonly Tour[] = [
  {
    title: 'How a price is found',
    text: 'A basket asks for its price once and keeps it. This is the way of one price, from the first question until the basket is paid.',
    size: '4 steps, 2 files',
    steps: [
      {
        title: 'The answer is kept for an hour',
        text: 'Whoever comes back finds the same price, because [it is kept]. The number is in minutes, and the plan says a day. This is the line to change.',
        file: 'checkout/price.ts',
        lines: [4, 4]
      },
      {
        title: 'A known price comes back at once',
        text: 'The basket is asked first. If it [has a total], nobody waits, and the shop hears nothing.',
        file: 'checkout/price.ts',
        lines: [5, 7]
      },
      {
        title: 'Only then the shop is asked',
        text: 'This is [the one request] that is left. Before, there were three, and each waited for the one before.',
        file: 'checkout/price.ts',
        lines: [8, 9]
      },
      {
        title: 'A paid basket is forgotten',
        text: 'Once the card is charged, [its price goes], so the next basket begins anew.',
        file: 'checkout/pay.ts',
        lines: [5, 6]
      }
    ]
  },
  {
    title: 'Where to start in the shop',
    text: 'Three files say most of what you have to know before you change something here.',
    size: '3 steps, 3 files',
    steps: [
      {
        title: 'Every page has its line here',
        text: 'What a person can open is in [one list]. Take the address from the browser, and you know the file to read.',
        file: 'routes.ts',
        lines: [4, 9]
      },
      {
        title: 'Money is always in cents',
        text: 'No amount has a point in it. It gets one [when it is shown], and nowhere else.',
        file: 'money.ts',
        lines: [4, 5]
      },
      {
        title: 'The tests say what must hold',
        text: 'Read their names first. [This one] is the promise that people notice when it breaks.',
        file: 'checkout/pay.test.ts',
        lines: [3, 7]
      }
    ]
  },
  {
    title: 'Keep the price with the basket',
    text: 'Pull request 51 asks the shop for each price once. Read it in this order, and you have seen all that matters.',
    size: '3 steps, 2 of 6 files',
    steps: [
      {
        title: 'What is new: an answer that stays',
        text: 'It looks for [an answer that is still good] before it asks anybody.',
        file: 'change:net/kept.ts',
        lines: [5, 8]
      },
      {
        title: 'The price uses it',
        text: '[The function] is the same as before, with that around it. The old line for the log is gone.',
        file: 'change:checkout/price.ts',
        lines: [2, 4]
      },
      {
        title: 'What to look at twice',
        text: 'A total that is there is [never asked for again], also when the basket has changed since. Is that what we want?',
        file: 'change:checkout/price.ts',
        lines: [5, 7]
      }
    ]
  }
]
