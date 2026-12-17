/** Why a "Für dich" pick was shown: the `Reason` kinds of rank.ts, and `none` for a pick without a reason. */
export const PICK_KINDS = ['follow', 'interest', 'hype', 'tier', 'explore', 'none', 'also', 'like', 'trait', 'novel'] as const;
export type PickKind = (typeof PICK_KINDS)[number];

/** The funnel steps of the picks (POST /funnel): per kind, a rail that showed one and a pick that was opened. */
export const PICK_STEPS = PICK_KINDS.flatMap((k) => [`pick_shown_${k}`, `pick_open_${k}`] as const);

/** The step to count, or null for a kind we don't know (an older or newer client). */
export function pickStep(what: 'shown' | 'open', kind: string): (typeof PICK_STEPS)[number] | null {
  return (PICK_KINDS as readonly string[]).includes(kind) ? `pick_${what}_${kind as PickKind}` : null;
}

/** Funnel rows summed per kind. `rate` is opened / shown (two decimals), null when the kind was never shown. */
export function pickReport(rows: readonly { step: string; count: number }[]) {
  const sum = (step: string) => rows.reduce((n, r) => (r.step === step ? n + r.count : n), 0);
  return PICK_KINDS.map((kind) => {
    const shown = sum(`pick_shown_${kind}`);
    const opened = sum(`pick_open_${kind}`);
    return { kind, shown, opened, rate: shown ? Math.round((opened / shown) * 100) / 100 : null };
  });
}
