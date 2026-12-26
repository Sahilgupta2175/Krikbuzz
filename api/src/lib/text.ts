// What fans type and others read: a message, a question, a name. Pure.

// Zero-width characters could hide a banned word, and direction controls would turn the text beside them around.
// (U+200D, the emoji joiner, is kept so emoji such as the woman technologist still render.)
const INVISIBLE = /[\u200B\u200C\u200E\u200F\u2060\u202A-\u202E\u2066-\u2069\uFEFF\u00AD]/g;

/** One clean line: invisible characters are removed, control characters and runs of whitespace become one space */
export const cleanLine = (s: string) => s.replace(INVISIBLE, '').replace(/\p{Cc}/gu, ' ').replace(/\s+/g, ' ').trim();

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
