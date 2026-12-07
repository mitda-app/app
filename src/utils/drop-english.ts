// The Drop editor's English (src/screens/manage/admin/drop.tsx): what the fields show and what a save sends. Pure.

type Pick = { kind: string; id: string };
const keyOf = (p: Pick) => `${p.kind}:${p.id}`;

/** The English fields the admin changed in the editor, blurbs by pick (`kind:id`). */
export type EnEdits = { title?: string; intro?: string; blurbs: Record<string, string> };
export const NO_EDITS: EnEdits = { blurbs: {} };

type Stored = { items: readonly Pick[]; en: { title: string; intro: string | null; blurbs: readonly string[] } | null };

/** What the English fields show: the admin's edit, else what the server has for that field or pick (read live). */
export function englishShown(drop: Stored | undefined, edits: EnEdits) {
  const stored = Object.fromEntries((drop?.items ?? []).map((p, i) => [keyOf(p), drop?.en?.blurbs[i] ?? '']));
  return { title: edits.title ?? drop?.en?.title ?? '', intro: edits.intro ?? drop?.en?.intro ?? '', blurbs: { ...stored, ...edits.blurbs } as Record<string, string> };
}

/**
 * The `en` argument of `drop.save`: only what was edited (blurbs in the picks' order, null = untouched), or nothing.
 * An emptied title is no edit: English can't stand without one, so the one there stays.
 */
export function enArg(edits: EnEdits, picks: readonly Pick[]) {
  const title = edits.title?.trim() ? edits.title : undefined;
  const blurbs = picks.map((p) => edits.blurbs[keyOf(p)] ?? null);
  const some = blurbs.some((b) => b !== null);
  if (title === undefined && edits.intro === undefined && !some) return {};
  return { en: { ...(title !== undefined && { title }), ...(edits.intro !== undefined && { intro: edits.intro }), ...(some && { blurbs }) } };
}
