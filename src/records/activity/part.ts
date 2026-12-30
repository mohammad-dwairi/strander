/** A part of an item or a ticket, in the rows that it is compared by. */
export interface Part {
  readonly name: string
  /** What several rows are called: "paragraphs". */
  readonly rowsName: string
  readonly rows: readonly string[]
}
