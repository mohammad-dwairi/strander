/** What a copy can be saved as. */
export const formats = {
  web: {
    name: 'Web page',
    about: 'One file that opens in any browser.',
    action: 'Save web page…'
  },
  pdf: {
    name: 'PDF or paper',
    about: 'Choose “Save as PDF” in the next dialog, or a printer.',
    action: 'Print…'
  },
  markdown: {
    name: 'Markdown',
    about: 'The text, with what it shows written out.',
    action: 'Save Markdown…'
  }
} as const

export type Format = keyof typeof formats
