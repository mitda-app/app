import { useSyncExternalStore } from 'react';

import { deviceValue } from '@/utils/device-value';
import type { Pin } from '@/utils/map-pins';

// The Place picked on the map, shared by the map (its selected pin) and the preview over it (a sheet route on iOS and
// Android, so it cannot take props). `height`: how much of the map the preview covers, once it is laid out.
const selection = deviceValue<{ pin?: Pin; height: number }>({ height: 0 });

export const getSelection = selection.get;
export const useSelection = () => useSyncExternalStore(selection.subscribe, selection.get, selection.get);

/** Another Place, or none (the preview closes itself). The last height stays until the new preview is measured, so the map pans once. */
export function selectPin(pin: Pin | undefined) {
  if (pin?.id !== selection.get().pin?.id) selection.set({ pin, height: pin ? selection.get().height : 0 });
}

export function setPreviewHeight(height: number) {
  if (selection.get().pin && height !== selection.get().height) selection.set({ ...selection.get(), height });
}
