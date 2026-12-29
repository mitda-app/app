// No live connection: is it the phone's network or our server? Anything that answers at our address (also the proxy's
// "502" in front of a backend that is down) proves the network is fine. Asked of our own address, never a third party.
// shortcut: a machine that is off entirely answers nothing and still counts as "no connection"; telling those two apart
// needs the phone's own network state (expo-network, a native module).
import { useSyncExternalStore } from 'react';

import { deviceValue } from './device-value';

/** What our address answered last ("HTTP 502"); undefined: nothing. */
const answer = deviceValue<string | undefined>(undefined);

export function askServer() {
  answer.set(undefined);
  // `no-cors`: an error page of the proxy has no CORS headers. The web then hides the status (0), the answer still counts.
  fetch(`${process.env.EXPO_PUBLIC_CONVEX_URL}/version`, { mode: 'no-cors', cache: 'no-store' }).then(
    (r) => answer.set(r.status ? `HTTP ${r.status}` : 'answers over HTTP'),
    () => {},
  );
}

/** While `useOffline` says `offline`: what our server answered, so the fault is ours and not the phone's network. */
export const useServerAnswer = () => useSyncExternalStore(answer.subscribe, answer.get, () => undefined);
