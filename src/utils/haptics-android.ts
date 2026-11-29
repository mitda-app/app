// No app imports here, so `node --test src/utils/haptics-android.test.ts` runs it directly.
// Android system haptics by API level (expo-haptics throws below the level a constant was added in): the crispest
// constant each level has, so every feedback in docs/design/COMPONENTS.md "Feedback" is felt on Android 8+.
// Values are expo-haptics' AndroidHaptics strings.
export type AndroidHaptic = 'tap' | 'select' | 'toggleOn' | 'toggleOff' | 'success' | 'error' | 'tick';

const table = {
  tap: ['virtual-key'],
  tick: [[34, 'segment-frequent-tick'], 'clock-tick'],
  select: [[34, 'segment-tick'], 'clock-tick'],
  toggleOn: [[34, 'toggle-on'], [30, 'confirm'], 'context-click'],
  toggleOff: [[34, 'toggle-off'], [30, 'gesture-end'], 'clock-tick'],
  success: [[30, 'confirm'], 'context-click'],
  error: [[30, 'reject'], 'long-press'],
} as const;

/** The expo-haptics constant to perform for `kind` on this API level. */
export function androidHaptic(kind: AndroidHaptic, api: number): string {
  const rows: readonly (string | readonly [number, string])[] = table[kind];
  for (const row of rows) if (typeof row === 'string' || api >= row[0]) return typeof row === 'string' ? row : row[1];
  return 'virtual-key';
}
