// What an admin reads of an error (manage-error.ts `adminError`). Pure, tested in error-detail.test.ts.

/** Everything there is: the backend's message carries its function, request id and stack; an error of the app brings its own. */
export function fullError(e: unknown): string {
  if (!(e instanceof Error)) return String(e);
  if (e.message.startsWith('[CONVEX')) return e.message;
  const head = `${e.name}: ${e.message}`;
  // V8 and Hermes begin the stack with the message, Safari does not.
  return !e.stack ? head : e.stack.includes(e.message) ? e.stack : `${head}\n${e.stack}`;
}

/** The same without the stack, for a status line or a toast. */
export const shortError = (e: unknown): string =>
  (e instanceof Error ? e.message : String(e))
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !/^at /.test(line) && line !== 'Called by client')
    .join(' ');
