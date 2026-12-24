// The parts of every "our terms changed" notice (docs/tech/LEGAL.md "The notices"): what is new, what stays, and the two dates.
import { Link, type Href } from 'expo-router';
import { View } from 'react-native';

import { pointsOf } from '@convex/lib/legalGist';
import { longDate } from '@convex/lib/terms';
import { DAY } from '@convex/lib/time';
import { cardSurface } from '@/components/card';
import { Icon } from '@/components/icon';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { brandSurface, categoryColors, colors, iconSize, lightColors, onSoft, radius, space, touchTarget } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { formatDayLong } from '@/utils/format';

/**
 * "Neu": what changed, a paragraph per version the reader missed, with the way into the whole text.
 * @use The change itself in every notice about changed terms: the sheet, the gate, Mein Place's card and page.
 * @not Any other news (`AnnouncementCard`). A note or a hint (`Card`).
 * @limit One per screen. `changed` is the version's own line, as published. `href` is left out only where the next tap leads to it anyway.
 */
export function TermsNew({ label, changed, href }: { label: string; changed: string; href?: Href }) {
  return (
    <OnSoft.Provider value>
      <View style={{ backgroundColor: brandSurface.flamingo, borderRadius: radius.xl, borderCurve: 'continuous', padding: space.lg, paddingBottom: href ? space.xs : space.lg, gap: space.xs }}>
        <ThemedText variant="label">{label}</ThemedText>
        {changed.split('\n').map((line) => (
          <ThemedText key={line}>{line}</ThemedText>
        ))}
        {href ? (
          <Touchable href={href} accessibilityRole="link" style={{ minHeight: touchTarget, justifyContent: 'center', alignSelf: 'flex-start' }}>
            <ThemedText variant="label" style={{ textDecorationLine: 'underline' }}>
              {t('legal.whole')}
            </ThemedText>
          </Touchable>
        ) : null}
      </View>
    </OnSoft.Provider>
  );
}

/**
 * Points of "Kurz gesagt", each with a check. `titles`: only their titles, where room is short.
 * @use "Das bleibt" in a notice about changed terms, and the gist a new venue agrees to.
 * @not The gist on a legal page (`ListRow`s in a `Section`). A list of features.
 * @limit `lines` come from the server as they are. Nothing without lines.
 */
export function TermsPoints({ title, lines, titles }: { title: string; lines: string[]; titles?: boolean }) {
  if (!lines.length) return null;
  return (
    <View style={{ gap: titles ? space.xs : space.sm }}>
      <ThemedText variant="label" tone="secondaryLabel">
        {title}
      </ThemedText>
      {pointsOf(lines.join('\n')).map((p) => (
        <View key={p.title} style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ width: iconSize.button, height: iconSize.button, borderRadius: radius.full, backgroundColor: lightColors.ok, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size="inline" color={onSoft.label} />
          </View>
          <View style={{ flex: 1 }}>
            <ThemedText variant="headline">{p.title}</ThemedText>
            {p.text && !titles ? (
              <ThemedText variant="subhead" tone="secondaryLabel">
                {p.text}
              </ThemedText>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const DOT = space.md;

/**
 * The two dates of a notice: until when to agree, and what happens from `from` on without a yes. `last`: the last week,
 * the first date turns yellow.
 * @use Under `TermsPoints`, right above the button, while the notice period runs.
 * @not At the gate: the date is over. A flow's progress (the step dots of setup).
 * @limit `without` says the consequence in full, in the label colour: never shortened, never moved to the small print.
 */
export function TermsDates({ from, last, agree, without }: { from: number; last?: boolean; agree: string; without: string }) {
  const lang = i18n.locale === 'en' ? 'en' : 'de';
  // `from` is a midnight: half a day before it is the last day to agree.
  const eve = from - DAY / 2;
  const steps = [
    { title: last ? t('legal.untilLast', { date: formatDayLong(eve) }) : t('legal.untilDay', { date: longDate(eve, lang) }), text: agree },
    { title: t('legal.fromDay', { date: longDate(from, lang) }), text: without },
  ];
  return (
    <View style={[cardSurface, { padding: space.md }]}>
      {steps.map((s, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: space.md }}>
          <View style={{ alignItems: 'center', paddingTop: space.xs }}>
            <View style={[{ width: DOT, height: DOT, borderRadius: radius.full, borderWidth: 2, borderColor: colors.label }, i === 0 && { backgroundColor: colors.label }]} />
            {i === 0 ? <View style={{ flex: 1, width: space.xxs, backgroundColor: colors.separator }} /> : null}
          </View>
          <View style={{ flex: 1, paddingBottom: i === 0 ? space.md : 0, gap: space.xxs }}>
            {i === 0 && last ? (
              <View style={{ alignSelf: 'flex-start', borderRadius: radius.full, paddingHorizontal: space.sm, marginLeft: -space.sm, backgroundColor: categoryColors.yellow.soft }}>
                <OnSoft.Provider value>
                  <ThemedText variant="label">{s.title}</ThemedText>
                </OnSoft.Provider>
              </View>
            ) : (
              <ThemedText variant="label">{s.title}</ThemedText>
            )}
            <ThemedText variant="subhead">{s.text}</ThemedText>
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * "Nicht einverstanden? Schreib uns.": the way to us for who can't reach the chat behind the gate.
 * @use Last on Mein Place's page about changed Partnerbedingungen.
 * @not Any other way to contact us ("Nachrichten", the settings row).
 */
export function TermsWrite({ email, more }: { email: string; more?: string }) {
  return (
    <ThemedText variant="subhead" tone="secondaryLabel" style={{ textAlign: 'center' }}>
      {t('legal.disagree')}{' '}
      <Link href={`mailto:${email}` as Href} style={{ textDecorationLine: 'underline' }}>
        {t('legal.write')}
      </Link>
      {more ? ` ${more}` : ''}
    </ThemedText>
  );
}
