/** The first letters of a name as the key of a tracker, such as "PAY" for "Payments" and "WAO" for "What about orders". */
export function keyFor(name: string) {
  const words =
    name
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toUpperCase()
      .match(/[A-Z0-9]+/g) ?? [];
  const letters =
    words.length > 2
      ? words.map((word) => word[0]).join("")
      : words.join("").slice(0, 3);
  return letters.replace(/^[0-9]+/, "").slice(0, MOST_KEY);
}

export const MOST_KEY = 6;

/** What a person typed for a key, without what none can have. */
export const cleanKey = (typed: string) =>
  typed
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/^[0-9]+/, "")
    .slice(0, MOST_KEY);

export const isKey = (key: string) => /^[A-Z][A-Z0-9]{1,5}$/.test(key);
