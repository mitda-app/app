import { useTonightHint } from '@/hooks/use-visit-hint';

/**
 * Checks tonight's events against where the phone is, for "Wie war's?" (docs/tech/VISITS.md). Renders nothing.
 * @use Once in the root layout: it runs `useTonightHint` for the morning-after question and draws nothing.
 * @not Anywhere else. The question itself is `VisitCards` on Pläne.
 */
export function TonightHint() {
  useTonightHint();
  return null;
}
