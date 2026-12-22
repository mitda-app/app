// Who pays what, as one table (docs/tech/SITE.md "Was kostet das?"): on /for-places (venue-cost.tsx) and on /partners.
// The price stands in the head, one row per question, the best column lit. No amount but zero (PRODUCT §12.1). It stands
// still and fits a window: nothing here scrolls or arrives (owner, 2026-12-22).
import type { Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { brandBody, brandBodyBold, brandSurface, colors, control, onSoft, radius, sitePlans as sp, siteStory, space } from '@/constants/theme';
import { t } from '@/i18n';

import { Css, m } from './motion';

type Head = { who: string; price: string; per: string; tag?: string; cta?: { label: string; href?: Href; onPress?: () => void } };
type Row = { label: string; /** One per head: '+' is a check, '-' a dash. */ cells: readonly string[] };

// A phone has no room for a column of labels: there each label stands over its row. Native is always that one.
const CSS = `
@media (min-width:${sp.wide}px){
[data-m=plan-row]{flex-wrap:nowrap!important}
[data-m=plan-label]{width:31%!important;padding:${space.lg}px ${space.lg}px ${space.lg}px 0!important}
[data-m=plan-head],[data-m=plan-act],[data-m=plan-cell]{width:23%!important}
[data-m=plan-cell]{padding:${space.lg}px!important}
[data-m=plan-act]{padding:${space.sm}px ${space.sm}px ${space.md}px!important}
[data-m=plan-act][data-d="1"]{background:${brandSurface.flamingo};border-radius:0 0 ${radius.xxl}px ${radius.xxl}px}
[data-m=plan-text]{font-size:${sp.cell}px!important;line-height:1.35!important}
}
`;
const third = { width: '33.33%', alignItems: 'center', justifyContent: 'center' } as const;

export function Table({ heads, rows, best }: { heads: readonly Head[]; rows: readonly Row[]; /** The column that is lit. */ best: number }) {
  const line = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator };
  const lit = (i: number, on: object) => (i === best ? on : null);
  const actions = heads.some((h) => h.cta);
  return (
    <View role="table" style={{ width: '100%', maxWidth: sp.width, alignSelf: 'center' }}>
      <Css css={CSS} />
      <View role="row" {...m('plan-row')} style={{ flexDirection: 'row' }}>
        <View role="cell" {...m('plan-label')} style={{ width: 0, padding: 0 }} />
        {heads.map((h, i) => (
          <OnSoft.Provider key={h.who} value={i === best ? 'ink' : false}>
            <View role="columnheader" {...m('plan-head')} style={[third, { justifyContent: 'flex-end', gap: space.xxs, paddingHorizontal: space.xs, paddingTop: space.md, paddingBottom: space.lg }, lit(i, { backgroundColor: brandSurface.ink, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl })]}>
              {h.tag ? (
                <ThemedText variant="captionStrong" style={{ color: brandSurface.flamingo, textAlign: 'center' }}>
                  {h.tag}
                </ThemedText>
              ) : null}
              <ThemedText variant="subhead" style={[brandBodyBold, { textAlign: 'center' }]}>
                {h.who}
              </ThemedText>
              <ThemedText variant="display" style={[/\d/.test(h.price) ? sp.sum : sp.word, { textAlign: 'center' }, lit(i, { color: brandSurface.flamingo })]}>
                {h.price}
              </ThemedText>
              <ThemedText variant="caption" tone="secondaryLabel" style={[brandBody, { textAlign: 'center' }]}>
                {h.per}
              </ThemedText>
            </View>
          </OnSoft.Provider>
        ))}
      </View>
      {rows.map((r, n) => (
        <View key={r.label} role="row" {...m('plan-row')} style={[{ flexDirection: 'row', flexWrap: 'wrap' }, line]}>
          <View role="rowheader" {...m('plan-label')} style={{ width: '100%', justifyContent: 'center', paddingTop: space.md, paddingBottom: space.xs }}>
            <ThemedText style={brandBodyBold}>{r.label}</ThemedText>
          </View>
          {r.cells.map((c, i) => (
            <OnSoft.Provider key={i} value={i === best}>
              <View role="cell" {...m('plan-cell')} style={[third, { minHeight: control.md, padding: space.sm }, lit(i, { backgroundColor: brandSurface.flamingo }), !actions && n === rows.length - 1 ? lit(i, { borderBottomLeftRadius: radius.xxl, borderBottomRightRadius: radius.xxl }) : null]}>
                {c === '+' ? (
                  <Icon name="checked" size="button" color={i === best ? onSoft.label : siteStory.kinds[0].strong} label={t('partners.yes')} />
                ) : c === '-' ? (
                  <Icon name="minus" size="body" color={i === best ? onSoft.secondaryLabel : colors.tertiaryLabel} label={t('partners.no')} />
                ) : (
                  <ThemedText {...m('plan-text')} variant="caption" style={[i === best ? brandBodyBold : brandBody, { textAlign: 'center' }]}>
                    {c}
                  </ThemedText>
                )}
              </View>
            </OnSoft.Provider>
          ))}
        </View>
      ))}
      {actions ? (
        // The way in: under its column where there is room, else one full button after the other.
        <View {...m('plan-row')} style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <View {...m('plan-label')} style={{ width: 0, padding: 0 }} />
          {heads.map((h, i) => (
            <View key={h.who} {...m('plan-act', i === best ? 1 : 0)} style={{ width: '100%', paddingTop: h.cta ? space.md : 0 }}>
              {h.cta ? (
                <Button accessibilityRole="link" label={h.cta.label} href={h.cta.href} onPress={h.cta.onPress} style={[{ paddingHorizontal: space.sm, minHeight: control.lg }, lit(i, { backgroundColor: brandSurface.ink })]} variant={i === best ? 'filled' : 'tonal'} color={i === best ? brandSurface.onInk : undefined} />
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const WHO = ['places', 'org', 'brands'] as const;
const HREF = { places: '/for-places', org: '/for-organizers', brands: '/for-brands' } as const;

/** Who pays on /partners: the three it speaks to. Guests stand under it, they pay nothing. */
export function PayTable() {
  const k = (key: string) => t(`partners.hub.pay.${key}`);
  return (
    <Table
      best={0}
      heads={WHO.map((w) => ({ who: k(`${w}.who`), price: k(`${w}.price`), per: k(`${w}.per`), cta: { label: k(`${w}.cta`), href: HREF[w] } }))}
      rows={(['get', 'later', 'known', 'sub'] as const).map((r) => ({ label: k(`rows.${r}.label`), cells: WHO.map((w) => k(`rows.${r}.${w}`)) }))}
    />
  );
}
