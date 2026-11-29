import { useTonightHint } from '@/hooks/use-visit-hint';

/** Checks tonight's events against where the phone is, for "Wie war's?" (docs/tech/VISITS.md). Renders nothing. */
export function TonightHint() {
  useTonightHint();
  return null;
}
