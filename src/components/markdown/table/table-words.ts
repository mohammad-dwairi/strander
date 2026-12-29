/** What the cells of a table say, and what each row after the first leads to in Strander. */
export interface TableWords {
  readonly rows: readonly (readonly string[])[]
  readonly hrefs: readonly (string | undefined)[]
}
