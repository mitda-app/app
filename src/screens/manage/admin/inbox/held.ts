// "Zurück" after a decision (owner, 2026-12-25): a decision is held back for as long as its toast stands, then sent. So
// every kind can be taken back the same way, and no mail or push is out before that. The entry leaves the list at once.
// The next decision sends the one before it, and so does leaving. Pure, with its clock handed in: ./held.test.ts.

type Timers = { set: (f: () => void, ms: number) => unknown; clear: (timer: never) => void };
const REAL: Timers = { set: (f, ms) => setTimeout(f, ms), clear: (timer) => clearTimeout(timer) };

export type Stamp = { text: string; yes: boolean };
/** `hidden`: the entries decided and not yet answered by the server. `done`: how many since the app was opened. `stamp`: the word over the panel, for a moment. */
export type Held = { hidden: ReadonlySet<string>; done: number; stamp?: Stamp };
export type Decision = { key: string; stamp: Stamp; send: () => Promise<unknown>; onError: (e: unknown) => void };

type Store = { get: () => Held; set: (next: Held) => void };

export function holder(store: Store, wait: { send: number; stamp: number }, timers: Timers = REAL) {
  let waiting: (() => void) | undefined;
  let stampTimer: unknown;
  const without = (key: string) => new Set([...store.get().hidden].filter((k) => k !== key));
  const clearStamp = () => {
    timers.clear(stampTimer as never);
    if (store.get().stamp) store.set({ ...store.get(), stamp: undefined });
  };
  return {
    clearStamp,
    /** Something waits to be sent. */
    pending: () => !!waiting,
    /** Sends what is held back, now. */
    flush: () => waiting?.(),
    count: () => store.set({ ...store.get(), done: store.get().done + 1 }),
    /** Takes the entry out of the list and sends the decision later. Returns the way back: false once it was sent. */
    hold({ key, stamp, send, onError }: Decision) {
      waiting?.();
      clearStamp();
      const { hidden, done } = store.get();
      store.set({ hidden: new Set([...hidden, key]), done: done + 1, stamp });
      stampTimer = timers.set(clearStamp, wait.stamp);
      const go = () => {
        stop();
        void send()
          .catch((e) => {
            store.set({ ...store.get(), done: Math.max(0, store.get().done - 1) });
            onError(e);
          })
          // The server's answer is in the list by now; one that failed is back in it.
          .finally(() => store.set({ ...store.get(), hidden: without(key) }));
      };
      const timer = timers.set(go, wait.send);
      const stop = () => {
        timers.clear(timer as never);
        if (waiting === go) waiting = undefined;
      };
      waiting = go;
      return () => {
        if (waiting !== go) return false;
        stop();
        clearStamp();
        store.set({ hidden: without(key), done: Math.max(0, store.get().done - 1) });
        return true;
      };
    },
  };
}
