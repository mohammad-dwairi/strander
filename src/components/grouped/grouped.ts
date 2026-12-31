/** Everything by its key, in the order that it came. */
export const grouped = <Key, One>(all: readonly One[], keyOf: (one: One) => Key) => {
  const groups = new Map<Key, One[]>()
  for (const one of all) {
    const key = keyOf(one)
    const group = groups.get(key)
    if (group) {
      group.push(one)
    } else {
      groups.set(key, [one])
    }
  }
  return groups
}
