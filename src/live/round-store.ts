import { store } from '@/utils/guest';

import { parseRoundSaved, ROUND_STORE_KEY, type RoundSaved } from './round-core';

// The last round this device showed a live surface for (round-core.ts `RoundSaved`).
export const loadRound = () => parseRoundSaved(store.get(ROUND_STORE_KEY));
export const saveRound = (s: RoundSaved) => store.set(ROUND_STORE_KEY, JSON.stringify(s));
