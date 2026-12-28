/** "1 item" and "2 items". */
export const count = (number: number, one = "item") =>
  `${number} ${one}${number === 1 ? "" : "s"}`;
