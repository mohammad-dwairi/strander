import { errorWords } from "../../../records/words";

export const wordsOf = (error: Parameters<typeof errorWords>[0] | null) =>
  error ? errorWords(error) : undefined;
