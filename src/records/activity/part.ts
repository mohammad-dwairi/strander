/** A part of an item or a ticket, in the rows that it is compared by. */
export interface Part {
  readonly name: string
  /** Whether each row has a number. */
  readonly isNumbered: boolean
  readonly rows: readonly string[]
}
