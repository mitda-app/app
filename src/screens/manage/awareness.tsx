import { AWARENESS, type AwarenessKey } from '@convex/lib/awareness';
import { ChoiceChips, Section } from '@/components/form';
import { t } from '@/i18n';

const label = (k: AwarenessKey) => t(`awareness.signal.${k}.label`);
const OPTIONS = AWARENESS.map((value) => ({ value, label: label(value) }));

/**
 * The awareness ticks of the place form and the event form (fixed list, no free text). New ticks wait for an admin:
 * `pending` = what the server holds back right now, `note` = why the last claim was rejected (convex/lib/awareness.ts).
 */
export function AwarenessSection({
  value,
  onChange,
  pending = [],
  note,
  event,
}: {
  value: AwarenessKey[];
  onChange: (value: AwarenessKey[]) => void;
  pending?: AwarenessKey[];
  note?: string | null;
  event?: boolean;
}) {
  const footer = [
    note && t('manage.awareness.rejected', { reason: note }),
    pending.length > 0 && t('manage.awareness.pending', { list: pending.map(label).join(', ') }),
    t(event ? 'manage.awareness.eventHint' : 'manage.awareness.hint'),
  ];
  return (
    <Section title={t('manage.awareness.title')} footer={footer.filter(Boolean).join(' ')}>
      <ChoiceChips options={OPTIONS} value={value} onChange={onChange} />
    </Section>
  );
}
