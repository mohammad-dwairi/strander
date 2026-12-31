import { expect, it } from 'vitest'

import { filesOfTour, sizeWords } from '../files-of-tour'

const step = (title: string, file: string) => ({ title, file, text: '', lines: null, commit: null })

it('should put the steps with their files, in the order that the tour comes to these', () => {
  const tour = {
    text: '',
    steps: [step('One', 'shop/src/pay.ts'), step('Two', 'shop/README.md'), step('Three', 'shop/src/pay.ts')]
  }
  expect(filesOfTour(tour)).toEqual([
    {
      folder: 'shop/src',
      files: [
        {
          file: 'shop/src/pay.ts',
          name: 'pay.ts',
          steps: [
            { step: 1, title: 'One' },
            { step: 3, title: 'Three' }
          ]
        }
      ]
    },
    {
      folder: 'shop',
      files: [{ file: 'shop/README.md', name: 'README.md', steps: [{ step: 2, title: 'Two' }] }]
    }
  ])
  expect(sizeWords(tour)).toBe('3 steps, 2 files')
  expect(sizeWords({ text: '', steps: [step('One', 'shop/a')] })).toBe('1 step, 1 file')
})
