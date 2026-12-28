/** A part of an item or a ticket, in the rows that it is compared by. */
export interface Part {
  readonly name: string;
  /** Whether each row has a number, as the steps of a plan. */
  readonly isNumbered: boolean;
  readonly rows: readonly string[];
}
