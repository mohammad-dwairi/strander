/** A list with one of its ids before another, or at the end when that is null. */
export function moved(
  ids: readonly string[],
  id: string,
  beforeId: string | null,
): readonly string[] {
  if (id === beforeId || !ids.includes(id)) return ids;
  const others = ids.filter((other) => other !== id);
  const at = beforeId === null ? -1 : others.indexOf(beforeId);
  return at < 0 ? [...others, id] : others.toSpliced(at, 0, id);
}
