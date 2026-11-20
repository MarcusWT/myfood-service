/** Lowercases ASCII A-Z only, matching SQLite's lower()/LIKE so in-memory and SQLite agree. */
export function lowerAscii(value: string): string {
  return value.replace(/[A-Z]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 32));
}
