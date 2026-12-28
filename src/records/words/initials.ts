/** The letters of a mark: the first of its first two words, or the first two of its only one. */
export function initialsOf(name: string) {
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [name];
  const letters =
    words.length > 1
      ? words.slice(0, 2).map((word) => [...word][0])
      : [...words[0]].slice(0, 2);
  return letters.join("").toUpperCase();
}
