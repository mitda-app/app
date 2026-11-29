/**
 * Answers to an action for this app session only (the server keeps nothing): requests in flight are shared, an answer
 * is fresh for `FRESH_MS` (a failed one for `FAILED_MS`, it may be a hiccup), and no request loads longer than `GIVE_UP_MS`.
 */
const FRESH_MS = 5 * 60_000;
const FAILED_MS = 30_000;
const GIVE_UP_MS = 8_000;

export function askOnce<A>(fallback: A, failed: (answer: A) => boolean) {
  const answers = new Map<string, { at: number; answer: A }>();
  const pending = new Map<string, Promise<A>>();
  return {
    FRESH_MS,
    get: (key: string) => answers.get(key)?.answer,
    fresh(key: string) {
      const hit = answers.get(key);
      return !!hit && Date.now() - hit.at < (failed(hit.answer) ? FAILED_MS : FRESH_MS);
    },
    clear: () => answers.clear(),
    /** The shared request for `key`, started with `run` when none is in flight. Never rejects: `fallback` instead. */
    ask(key: string, run: () => Promise<A>) {
      let request = pending.get(key);
      if (!request) {
        let timer: ReturnType<typeof setTimeout> | undefined;
        request = Promise.race([run(), new Promise<A>((resolve) => (timer = setTimeout(() => resolve(fallback), GIVE_UP_MS)))])
          .catch(() => fallback)
          .then((answer) => {
            clearTimeout(timer);
            answers.set(key, { at: Date.now(), answer });
            pending.delete(key);
            return answer;
          });
        pending.set(key, request);
      }
      return request;
    },
  };
}
