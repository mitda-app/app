/**
 * The backend contract between this code and the app builds out there (the update gate, src/components/update-gate.tsx).
 * `API_LEVEL`: the contract this code speaks; every client build gets it baked in. `MIN_API_LEVEL`: the oldest client
 * level the backend still serves. When a backend change breaks older clients, bump `API_LEVEL` and raise `MIN_API_LEVEL`
 * to the new level in the same change: older builds then show the update screen instead of breaking.
 * Scripts read both by name: keep them as plain `export const X = <integer>;`.
 */
export const API_LEVEL = 1;
export const MIN_API_LEVEL = 1;
