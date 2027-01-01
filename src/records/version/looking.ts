/** What a version is compared with: another one, what the document says now, or nothing, which shows it as it was. */
export type Beside = number | 'now' | 'nothing'

/** The version of a document that is on screen in the place of its text. */
export interface Looking {
  readonly number: number
  readonly beside: Beside
  readonly areSides: boolean
}

/** Looks at a version, beside the one before it. */
export const lookAt = (number: number, areSides = false): Looking => ({
  number,
  beside: number > 1 ? number - 1 : 'nothing',
  areSides
})
