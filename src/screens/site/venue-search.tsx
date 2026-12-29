// How a venue starts on /for-places (docs/tech/SITE.md "The lead flow"): not with a form but with its own name. The
// field takes the name and goes to /for-places/start, which finds the listing. Also the pill of the flow's own fields and of the waitlist.
import { router } from 'expo-router';
import { TextInput, View, type TextInputProps } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { brandBody, brandSurface, control, onPoster, onSoft, radius, shadow, site, sitePoster, siteShell, siteStory, space, type } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

import { Css, m } from './motion';

/** `card`: a soft field on the form's white card (ask.tsx). `paper`: white, on the partner pages' fixed light grounds and their ink. `ink`: on the venue page's ink hero, which is ink at every hour: a light field, the one bright thing to type in. `poster`: on a poster band, by the clock (theme `onPoster`). */
type PillTone = 'ink' | 'poster' | 'paper' | 'card';
const night = sitePoster.night;
const pillColors = (tone: PillTone) => (tone === 'card' ? { ...onSoft, card: siteStory.greys[0] } : tone === 'paper' ? { ...onSoft, card: brandSurface.cardSelected } : tone === 'ink' ? { label: sitePoster.day.fg, secondaryLabel: sitePoster.day.muted, card: night.fg } : onPoster);

// The pill keeps the focus ring (the field inside has none of its own); below `site.stack` px field and button stack.
const CSS = `
[data-m=venue-pill]:focus-within{outline:${siteShell.ring.width}px solid var(--site-fg);outline-offset:${siteShell.ring.offset}px}
[data-m=venue-pill][data-d="1"]:focus-within{outline-color:${night.fg}}
[data-m=venue-pill][data-d="2"]:focus-within{outline-color:${brandSurface.blue}}
[data-m=site] [data-m=venue-field]:focus-visible{outline:none}
@media (max-width:${site.stack}px){div[data-m=venue-pill]{flex-direction:column!important;align-items:stretch!important;border-radius:${radius.xxl}px!important}}
`;

/** The widest a field of the lead flow gets, on /for-places and on /for-places/start alike. */
export const pillWidth = site.wide * 1.6;

/**
 * The site's one field shape (the lead flow, the waitlist): with `cta` its button sits inside it, without one it is a
 * plain field of the same height. `label` is what a screen reader hears. `icon`: in front of the text (the help centre's search).
 */
export function Pill({ tone, label, icon, cta, busy, onSubmit, ...input }: TextInputProps & { tone: PillTone; label: string; icon?: 'search'; cta?: string; busy?: boolean; onSubmit?: () => void }) {
  const c = pillColors(tone);
  return (
    <View {...m('venue-pill', tone === 'poster' ? 0 : tone === 'ink' ? 1 : 2)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, padding: space.xs, borderRadius: radius.full, backgroundColor: c.card, boxShadow: tone === 'card' ? undefined : shadow.floating }}>
      <Css css={CSS} />
      {icon ? (
        <View style={{ marginLeft: space.lg, marginRight: -space.sm }}>
          <Icon name={icon} size="button" color={c.secondaryLabel} />
        </View>
      ) : null}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.secondaryLabel}
        onSubmitEditing={onSubmit}
        {...input}
        {...m('venue-field')}
        style={[type.body, brandBody, { flex: 1, minWidth: 0, minHeight: control.lg, paddingHorizontal: space.lg, color: c.label }]}
      />
      {cta && onSubmit ? <Button label={cta} onPress={onSubmit} busy={busy} style={{ minHeight: control.lg }} /> : null}
    </View>
  );
}

/**
 * "Wie heißt Ihr Place?" and "Eintrag suchen": the page's one action, in the hero and on the closing poster. Sends
 * nothing: the name goes along to /for-places/start. `name` / `onName`: the page keeps it, because it shows it.
 * `bare`: without the line under it. `day`: the evening the page asked for; the form starts with it.
 */
export function VenueSearch({ tone, center, bare, name, onName, day }: { tone: PillTone; center?: boolean; bare?: boolean; day?: number; name: string; onName: (name: string) => void }) {
  const go = () => {
    haptic.tap();
    router.push({ pathname: '/for-places/start', params: { ...(name.trim() && { q: name.trim() }), ...(day && { day }) } });
  };
  return (
    <View style={{ gap: space.md, width: '100%', maxWidth: pillWidth, ...(center ? { alignSelf: 'center' } : null) }}>
      <Pill
        tone={tone}
        value={name}
        onChangeText={onName}
        onSubmit={go}
        label={t('site.venues.find.label')}
        placeholder={t('site.venues.find.placeholder')}
        cta={t('site.venues.find.cta')}
        autoComplete="organization"
        autoCorrect={false}
        enterKeyHint="search"
      />
      {bare ? null : (
        <ThemedText {...({ dataSet: { t: 'pretty' } } as object)} variant="subhead" style={[brandBody, { color: pillColors(tone).secondaryLabel }, center ? { alignSelf: 'center', textAlign: 'center' } : null]}>
          {t('site.venues.find.fine')}
        </ThemedText>
      )}
    </View>
  );
}
