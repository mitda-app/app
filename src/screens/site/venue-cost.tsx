// "Was kostet das?" on /for-places (docs/tech/SITE.md, docs/PRODUCT.md §12.1, mock-up docs/design/mockups/free-to-paid.html §3):
// what stays free, what costs after the start, and the founding partners' better deal, before anyone asks. No price,
// discount or date anywhere: nothing here knows one. The founding column comes last and on ink, the only one better
// than "Nach dem Start" (the decoy); its tag is true and dateless; the partners' pictures show only from 5 on.
import { useQuery } from 'convex/react';
import { StyleSheet, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { brandBody, brandBodyBold, brandSurface, categoryColors, colors, control, radius, site, sitePoster, siteShell, space, useBrand } from '@/constants/theme';
import { DEFAULT_CITY } from '@/hooks/use-city';
import { t } from '@/i18n';

import { Css, m } from './motion';
import { onInk, P, Pitch } from './shell';
import { SiteImg } from './img';

const web = process.env.EXPO_OS === 'web';
const c = siteShell.cost;
const inkLine = sitePoster.night.fill;

type Cell = { text: string; yes?: boolean; quiet?: boolean };
type Col = 'now' | 'later' | 'founding';
const ROWS = ['place', 'follow', 'deals', 'yes'] as const;
const COLS: readonly Col[] = ['now', 'later', 'founding'];

function cells(): Record<(typeof ROWS)[number], Record<Col, Cell>> {
  const k = (key: string) => t(`site.venues.cost.${key}`);
  const free: Cell = { text: k('free'), yes: true };
  return {
    place: { now: free, later: free, founding: free },
    follow: { now: free, later: free, founding: free },
    deals: { now: free, later: { text: k('fee'), quiet: true }, founding: { text: k('less') } },
    yes: { now: { text: k('none'), quiet: true }, later: { text: k('pause'), quiet: true }, founding: { text: k('pause') } },
  };
}

// The table needs the room of four columns: below `c.wide` the stacked version shows instead. Both are in the server's
// HTML and CSS picks one, so nothing reflows on hydration; the hidden one is out of the accessibility tree too.
const CSS = `
[data-m=cost-wide]{display:none!important}
@media (min-width:${c.wide}px){[data-m=cost-wide]{display:flex!important}[data-m=cost-narrow]{display:none!important}}
`;

/** One answer: a filled check before what is free, quiet text for what is not the best. `ink`: on the founding column. */
function Answer({ cell, ink }: { cell: Cell; ink?: boolean }) {
  const brand = useBrand();
  const text = ink ? (
    <ThemedText style={[brandBodyBold, { flexShrink: 1, color: onInk.fg }]}>{cell.text}</ThemedText>
  ) : (
    <ThemedText tone={cell.quiet ? 'secondaryLabel' : 'label'} style={[cell.yes ? brandBodyBold : brandBody, { flexShrink: 1 }]}>
      {cell.text}
    </ThemedText>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      {cell.yes ? <Icon name="checked" size="body" color={ink ? categoryColors.green.soft : brand.selected} /> : null}
      {text}
    </View>
  );
}

/** "Nur bis zur Ankündigung" over the founding column's name. */
function Founding() {
  return (
    <View style={{ alignItems: 'flex-start', gap: space.sm }}>
      <View style={{ paddingHorizontal: space.sm, paddingVertical: space.xxs, borderRadius: radius.full, backgroundColor: brandSurface.flamingo }}>
        <ThemedText variant="captionStrong" style={{ color: brandSurface.ink }}>
          {t('site.venues.cost.tag')}
        </ThemedText>
      </View>
      <ThemedText variant="display" style={[c.head, { color: onInk.fg }]}>
        {t('site.venues.cost.cols.founding')}
      </ThemedText>
    </View>
  );
}

const pad = { paddingVertical: space.md, paddingHorizontal: space.lg, justifyContent: 'center' } as const;
const rule = { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator } as const;

/** From `c.wide`: one table of four columns, the founding one an ink column with rounded ends. */
function Wide() {
  const rows = cells();
  const flex = (i: number) => ({ flexGrow: c.columns[i], flexShrink: 1, flexBasis: 0 });
  const ink = (last: boolean) => ({ backgroundColor: brandSurface.ink, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, borderBottomColor: inkLine });
  return (
    <View role="table" {...m('cost-wide')}>
      <View role="row" style={{ flexDirection: 'row', alignItems: 'stretch' }}>
        <View style={[flex(0), pad, rule]} />
        {(['now', 'later'] as const).map((col, i) => (
          <View key={col} role="columnheader" style={[flex(i + 1), pad, rule, { justifyContent: 'flex-end' }]}>
            <ThemedText variant="label" tone="secondaryLabel" style={brandBodyBold}>
              {t(`site.venues.cost.cols.${col}`)}
            </ThemedText>
          </View>
        ))}
        <View role="columnheader" style={[flex(3), pad, ink(false), { paddingTop: space.lg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl }]}>
          <Founding />
        </View>
      </View>
      {ROWS.map((r, ri) => {
        const last = ri === ROWS.length - 1;
        return (
          <View key={r} role="row" style={{ flexDirection: 'row', alignItems: 'stretch' }}>
            <View role="rowheader" style={[flex(0), pad, rule]}>
              <ThemedText style={brandBodyBold}>{t(`site.venues.cost.rows.${r}`)}</ThemedText>
            </View>
            {COLS.map((col, i) =>
              col === 'founding' ? (
                <View key={col} role="cell" style={[flex(3), pad, ink(last), last ? { borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl } : null]}>
                  <Answer cell={rows[r][col]} ink />
                </View>
              ) : (
                <View key={col} role="cell" style={[flex(i + 1), pad, rule]}>
                  <Answer cell={rows[r][col]} />
                </View>
              ),
            )}
          </View>
        );
      })}
    </View>
  );
}

/**
 * A phone: "Heute" and "Nach dem Start" condensed, each row's name over its two answers, then the founding column as its
 * own ink card, last and the strongest thing in the section, as in the table.
 */
function Narrow() {
  const rows = cells();
  const half = { flexGrow: 1, flexShrink: 1, flexBasis: 0 } as const;
  return (
    <View {...m('cost-narrow')} style={{ gap: space.xl }}>
      <View>
        <View style={[{ flexDirection: 'row', gap: space.lg, paddingBottom: space.sm }, rule]}>
          {(['now', 'later'] as const).map((col) => (
            <ThemedText key={col} variant="label" tone="secondaryLabel" style={[brandBodyBold, half]}>
              {t(`site.venues.cost.cols.${col}`)}
            </ThemedText>
          ))}
        </View>
        {ROWS.map((r) => (
          <View key={r} style={[{ gap: space.xs, paddingVertical: space.md }, rule]}>
            <ThemedText variant="subhead" style={brandBodyBold}>
              {t(`site.venues.cost.rows.${r}`)}
            </ThemedText>
            <View style={{ flexDirection: 'row', gap: space.lg }}>
              {(['now', 'later'] as const).map((col) => (
                <View key={col} style={half}>
                  <Answer cell={rows[r][col]} />
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
      <View style={{ gap: space.lg, padding: space.xl, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: brandSurface.ink }}>
        <Founding />
        <View>
          {ROWS.map((r, i) => (
            <View key={r} style={{ gap: space.xxs, paddingVertical: space.md, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: inkLine }}>
              <ThemedText variant="subhead" style={[brandBody, { color: onInk.muted }]}>
                {t(`site.venues.cost.rows.${r}`)}
              </ThemedText>
              <Answer cell={rows[r].founding} ink />
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

/** The founding partners so far (from 5 on, `api.recap.partners`), the promise of 2 months' notice, and the way to the form. */
function Proof({ onJoin }: { onJoin: () => void }) {
  const partners = useQuery(api.recap.partners, { citySlug: DEFAULT_CITY });
  const t3 = c.thumb + 2 * c.ring;
  return (
    <View
      {...m('reveal', 1)}
      style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xl, padding: space.xl, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: colors.groupedBackground }}>
      <View style={{ flexGrow: 2, flexShrink: 1, flexBasis: site.wide, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.lg }}>
        {partners ? (
          // Arrives after the page: it rises in instead of popping (motion.tsx `in`).
          <View {...m('in')} style={{ flexDirection: 'row' }}>
            {partners.faces.map((f, i) => (
              <View
                key={f.image}
                style={{
                  width: t3,
                  height: t3,
                  marginLeft: i ? -c.overlap : 0,
                  borderWidth: c.ring,
                  borderColor: colors.groupedBackground,
                  borderRadius: radius.md + c.ring,
                  borderCurve: 'continuous',
                  overflow: 'hidden',
                }}>
                <SiteImg source={{ uri: f.image }} alt={f.name} size={[c.thumb, c.thumb]} style={{ width: c.thumb, height: c.thumb, borderRadius: radius.md }} />
              </View>
            ))}
          </View>
        ) : null}
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column, gap: space.xxs }}>
          {partners ? (
            <ThemedText {...m('in')} variant="headline" style={brandBodyBold}>
              {t('site.venues.cost.proof', { count: partners.count })}
            </ThemedText>
          ) : null}
          <ThemedText tone="secondaryLabel" style={brandBody}>
            {t('site.venues.cost.notice')}
          </ThemedText>
        </View>
      </View>
      <View style={{ flexGrow: 1, flexBasis: site.column, maxWidth: web ? site.wide : undefined }}>
        <Button accessibilityRole="link" label={t('site.venues.cost.cta')} onPress={onJoin} style={{ minHeight: control.lg }} />
      </View>
    </View>
  );
}

/** The section: between "So läuft es ab." and the facts. `onJoin` jumps to the form at the bottom like the page's other buttons. */
export function VenueCost({ onJoin }: { onJoin: () => void }) {
  return (
    <>
      <Css css={CSS} />
      <View style={{ gap: space.md }}>
        {/* The question big, its answer right under it as the lead: read as one (no label over a headline that answers it). */}
        <Pitch>{t('site.venues.cost.title')}</Pitch>
        <P lead>{t('site.venues.cost.lede')}</P>
        <P>{t('site.venues.cost.founding')}</P>
      </View>
      <View {...m('reveal', 1)}>
        {web ? <Wide /> : null}
        <Narrow />
      </View>
      <Proof onJoin={onJoin} />
      <View {...m('reveal', 2)} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.lg, rowGap: space.xs }}>
        {/* shortcut: the names in the display font; a scanned signature (SVG) replaces them once the owner sends one. */}
        <ThemedText variant="displaySmall">{t('site.venues.cost.sign')}</ThemedText>
        <ThemedText tone="secondaryLabel" style={[brandBody, { flexShrink: 1 }]}>
          {t('site.venues.cost.signLine')}
        </ThemedText>
      </View>
    </>
  );
}
