// Wording an agent suggests for the managed legal texts (docs/tech/LEGAL.md "Suggestions"): stored in `legalProposals`,
// offered in the admin's editor, taken over and published only by the admin. Pure.
import { blocksOf, type LegalDoc } from './terms.ts';

/** Each edit swaps `from`, which stands in the text exactly once, for `to`. */
export type Edit = { from: string; to: string };
export type Proposal = { doc: LegalDoc; title: string; why: string; edits: readonly Edit[] };

/** The text with the proposal in it. The same text: it is in already. Null: the text has changed since and it no longer fits. */
export function apply(text: string, { edits }: Pick<Proposal, 'edits'>): string | null {
  let out = text;
  for (const { from, to } of edits) {
    // Nothing of an edit is left to do once its new words stand there, or for a mere removal once the old ones are gone.
    if (out.includes(to) && (to.includes(from) || !out.includes(from))) continue;
    const parts = out.split(from);
    if (parts.length !== 2) return null;
    out = parts.join(to);
  }
  return out;
}

/** Why a proposal can't be offered against `text`, the newest version; null when it can. */
export function proposalProblem(text: string, p: Pick<Proposal, 'edits'>): string | null {
  const out = apply(text, p);
  if (out === null) return 'does not fit the newest text: an edit’s old words are missing or stand there twice';
  if (out === text) return 'is in the newest text already';
  // Other paragraphs name the sections by number.
  if (blocksOf(out).length !== blocksOf(text).length) return 'adds or removes a section';
  return null;
}
