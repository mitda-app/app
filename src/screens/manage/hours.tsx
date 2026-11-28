import { useState } from 'react';

import { formatExceptions, formatRanges, parseExceptions, parseRanges, type Hours } from '@convex/lib/hours';
import { Field, Section } from '@/components/form';
import { weekday } from '@/components/hours';
import { t } from '@/i18n';

const DAYS = [0, 1, 2, 3, 4, 5, 6];

/**
 * Opening hours in the place form: one text field per weekday ("18-3, 11:30-14") and one for dated exceptions.
 * `value` is what `manage.updatePlace` takes: undefined while untouched (imported hours keep their OpenStreetMap
 * credit), null when everything is empty (= unknown). `bad`: something can't be read, don't send.
 * shortcut: typed times instead of time pickers; build a picker row when venues trip over the format.
 */
export function useHours(initial: Hours | null) {
  const [days, setDays] = useState(() => DAYS.map((d) => formatRanges(initial?.week[d] ?? [])));
  const [dated, setDated] = useState(() => formatExceptions(initial?.exceptions, t('hours.closed')));
  const [start] = useState(() => JSON.stringify([days, dated]));
  const week = days.map(parseRanges);
  const exceptions = parseExceptions(dated);
  const bad = exceptions === null || week.some((ranges) => ranges === null);
  const empty = !bad && exceptions.length === 0 && week.every((ranges) => ranges!.length === 0);
  const value = bad || JSON.stringify([days, dated]) === start ? undefined : empty ? null : { week: week as Hours['week'], exceptions };
  return {
    bad,
    value,
    section: (
      <Section title={t('hours.title')} footer={t('hours.formHint')}>
        {DAYS.map((d) => (
          <Field
            key={d}
            label={weekday(d, 'long')}
            value={days[d]}
            onChangeText={(text) => setDays(days.map((old, i) => (i === d ? text : old)))}
            placeholder="18-3"
            autoCapitalize="none"
            maxLength={60}
            error={week[d] === null ? t('hours.bad') : undefined}
          />
        ))}
        <Field
          label={t('hours.exceptions')}
          hint={t('hours.exceptionsHint')}
          value={dated}
          onChangeText={setDated}
          multiline
          autoCapitalize="none"
          maxLength={1500}
          error={exceptions === null ? t('hours.badException') : undefined}
        />
      </Section>
    ),
  };
}
