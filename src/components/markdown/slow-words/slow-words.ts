/** The scripts that write a sentence without a space. WebKit looks their words up to find where a line can end. */
export const lookedUp =
  "\\p{sc=Thai}\\p{sc=Laoo}\\p{sc=Khmr}\\p{sc=Mymr}\\p{sc=Tibt}\\p{sc=Tale}\\p{sc=Talu}\\p{sc=Lana}";

/** The letters and signs that look the same whatever stands beside them. Any other joins its neighbours, or is a mark. */
const alone =
  "\\0-\\u02ff\\u2000-\\u2bff\\u3000-\\u303f\\uff00-\\uffef\\p{sc=Latn}\\p{sc=Grek}\\p{sc=Cyrl}\\p{sc=Hang}\\p{sc=Hani}\\p{sc=Hira}\\p{sc=Kana}\\p{Extended_Pictographic}";

export const isLookedUp = new RegExp(`[${lookedUp}]`, "u");

/** Where a word goes from one of the scripts that are looked up to another character. */
export const change = new RegExp(`[${lookedUp}](?=[^${lookedUp}])`, "gu");

/** A character that joins its neighbours, or is a mark. */
export const joins = new RegExp(`[^${lookedUp}${alone}]`, "u");

/** The scripts that are written from right to left. */
const leftwards = "\\u0590-\\u08ff\\ufb1d-\\ufdff\\ufe70-\\ufefc";

export const toOtherSide = new RegExp(
  `[${leftwards}][^${leftwards}\\p{L}\\p{N}]*(?![${leftwards}])[\\p{L}\\p{N}]`,
  "gu",
);

/** The signs that turn the direction by themselves. Nobody writes many, and each takes as long as some words. */
export const turns = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

export const countOf = (sign: RegExp, text: string) =>
  text.match(sign)?.length ?? 0;
