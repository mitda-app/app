/** Stable small number from a string (an id, a name), so the same input always picks the same art. */
export const hashString = (s: string) => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
