export const without = <Row>(rows: readonly Row[], place: number) =>
  rows.filter((_, other) => other !== place);
