import { store } from '@/utils/guest';

import { DEAL_STORE_KEY, parseDealSaved, type DealSaved } from './deal-core';

// The last deal this device showed a live surface for (deal-core.ts `DealSaved`).
export const loadDeal = () => parseDealSaved(store.get(DEAL_STORE_KEY));
export const saveDeal = (s: DealSaved) => store.set(DEAL_STORE_KEY, JSON.stringify(s));
