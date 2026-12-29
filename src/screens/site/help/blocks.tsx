// What a help article is made of (types.ts, docs/tech/SITE.md "Help"): the line of time, the steps, "what it says, what to
// do", the table, the one warning, the cap chart, the short questions. Native draws the same, standing still and upright.
import type { Href } from 'expo-router';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { brandBody, brandBodyBold, brandSurface, categoryColors, colors, control, onSoft, radius, signColors, site, siteHelp as sh, siteMotion, sitePlans, siteStory, space, useBrand, type CategoryFamily } from '@/constants/theme';
import { t } from '@/i18n';
import { launched } from '@/utils/app-links';

import { Css, m } from '../motion';
import type { HelpBlock, See } from './types';

type Of<K extends HelpBlock['kind']> = Extract<HelpBlock, { kind: K }>;
type Look = { family: CategoryFamily };

/** Buttons into the app: once it is out, and always in the app itself (as on the start page). */
export const open = launched || process.env.EXPO_OS !== 'web';

// The line of time lies down where there is room, stands up on a phone and in the app. The held button fills by itself;
// without motion its veil stays away.
const CSS = `
@keyframes help-draw{from{transform:scale(var(--from))}}
@keyframes help-hold{0%,15%{transform:scaleX(0);opacity:.25}50%,85%{transform:none;opacity:.25}95%,100%{transform:none;opacity:0}}
@keyframes help-grow{from{transform:scaleY(0)}}
[data-m=help-line]{--from:1,0;transform-origin:top;animation:help-draw 450ms ${siteMotion.out} both}
${[0, 1, 2].map((d) => `[data-m=help-line][data-d="${d}"]{animation-delay:${300 + d * 260}ms}`).join('')}
[data-m=help-hold]{transform-origin:left;animation:help-hold 4s linear infinite}
[data-m=help-bar]{transform-origin:bottom;animation:help-grow 700ms ${siteMotion.out} both}
${Array.from({ length: 10 }, (_, d) => `[data-m=help-bar][data-d="${d}"]{animation-delay:${d * 60}ms}`).join('')}
@media (min-width:${sitePlans.wide}px){
[data-m=help-time]{flex-direction:row!important}
[data-m=help-part]{flex-direction:column!important;flex-basis:0px!important}
[data-m=help-line]{--from:0,1;transform-origin:left;width:100%!important;height:${sh.bar}px!important;border-radius:0!important}
[data-m=help-part]:first-child>[data-m=help-line]{border-radius:${sh.bar}px 0 0 ${sh.bar}px!important}
[data-m=help-part]:last-child>[data-m=help-line]{border-radius:0 ${sh.bar}px ${sh.bar}px 0!important}
[data-m=help-words]{padding:${space.lg}px ${space.xl}px 0 0!important}
}
`;

/** The blocks' stylesheet, once per article. */
export const HelpCss = () => <Css css={CSS} />;

/** A text of the articles: what stands between two `*` is a button or a place to tap, and is bold. */
function Marked({ text, muted, style }: { text: string; muted?: boolean; style?: StyleProp<TextStyle> }) {
  return (
    <ThemedText tone={muted ? 'secondaryLabel' : undefined} style={[brandBody, style]}>
      {text.split('*').map((part, i) =>
        i % 2 ? (
          <ThemedText key={i} tone={muted ? 'secondaryLabel' : undefined} style={brandBodyBold}>
            {part}
          </ThemedText>
        ) : (
          part
        ),
      )}
    </ThemedText>
  );
}

export function Title({ children }: { children: string }) {
  return (
    <ThemedText variant="displaySmall" accessibilityRole="header" aria-level={2} style={sh.title}>
      {children}
    </ThemedText>
  );
}

function Time({ block: { parts, span }, family }: { block: Of<'time'> } & Look) {
  // Deals run from their topic's colour into the deal's own plum; the end is ink, on dark ground the text's colour.
  const line = [categoryColors[family].soft, family === 'orange' ? brandSurface.plum : categoryColors[family].strong, colors.label];
  return (
    <View role="list" {...m('help-time')}>
      {parts.map(([big, name, text], i) => (
        <View key={big} role="listitem" {...m('help-part')} style={{ flexDirection: 'row', flexGrow: span?.[i] ?? 1 }}>
          <View
            {...m('help-line', i)}
            style={{
              width: sh.barDown,
              backgroundColor: line[i],
              borderTopLeftRadius: i ? 0 : sh.barDown,
              borderTopRightRadius: i ? 0 : sh.barDown,
              borderBottomLeftRadius: i < parts.length - 1 ? 0 : sh.barDown,
              borderBottomRightRadius: i < parts.length - 1 ? 0 : sh.barDown,
            }}
          />
          <View {...m('help-words')} style={{ flexShrink: 1, paddingLeft: space.lg, paddingBottom: i < parts.length - 1 ? space.xl : 0 }}>
            <ThemedText variant="displaySmall" style={sh.big}>
              {big}
            </ThemedText>
            <ThemedText style={brandBodyBold}>{name}</ThemedText>
            <ThemedText tone="secondaryLabel" style={brandBody}>
              {text}
            </ThemedText>
          </View>
        </View>
      ))}
    </View>
  );
}

/** The one thing a step is about. A picture unless it can lead there; the text says it, so a screen reader skips the picture. */
function Shown({ see }: { see: See }) {
  const brand = useBrand();
  if (see.kind === 'button' && see.to && open) return <Button accessibilityRole="link" icon={see.icon} label={see.label} href={see.to as Href} style={{ alignSelf: 'flex-start' }} />;
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ alignItems: 'flex-start' }}>
      {see.kind === 'sign' ? (
        <View style={{ width: sh.sign, height: sh.sign, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: signColors.mint }}>
          <ThemedText variant="headline" style={{ color: brandSurface.ink, fontFamily: sh.title.fontFamily }}>
            {see.word}
          </ThemedText>
          <ThemedText variant="subhead" style={[brandBody, { color: brandSurface.ink }]}>
            {see.name}
          </ThemedText>
        </View>
      ) : (
        <View style={{ minHeight: control.md, paddingHorizontal: space.xl, flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.full, overflow: 'hidden', backgroundColor: brand.accent }}>
          {see.kind === 'hold' ? <View {...m('help-hold')} style={[StyleSheet.absoluteFill, { backgroundColor: brandSurface.ink, opacity: 0 }]} /> : see.icon ? <Icon name={see.icon} size="body" color={brand.onAccent} /> : null}
          <ThemedText variant="label" tone="onAccent">
            {see.label}
          </ThemedText>
        </View>
      )}
    </View>
  );
}

function Steps({ block: { steps }, family }: { block: Of<'steps'> } & Look) {
  return (
    <View role="list" style={{ gap: space.xxl }}>
      {steps.map((step, i) => (
        <View key={step.title} role="listitem" style={{ flexDirection: 'row', gap: space.lg }}>
          <View style={{ width: control.md, height: control.md, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: categoryColors[family].soft }}>
            <OnSoft.Provider value>
              <ThemedText variant="headline" style={brandBodyBold}>
                {i + 1}
              </ThemedText>
            </OnSoft.Provider>
          </View>
          <View style={{ flex: 1, maxWidth: sh.text, gap: space.xs }}>
            {/* As high as the number, so a title of one line stands beside its middle. */}
            <View style={{ minHeight: control.md, justifyContent: 'center' }}>
              <ThemedText variant="title" accessibilityRole="header" aria-level={3} style={brandBodyBold}>
                {step.title}
              </ThemedText>
            </View>
            <Marked text={step.text} />
            {step.see ? (
              <View style={{ marginTop: space.md }}>
                <Shown see={step.see} />
              </View>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const line = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator } as const;
const lastLine = { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator } as const;

function Says({ block: { rows } }: { block: Of<'look'> }) {
  return (
    <View role="list" style={lastLine}>
      {rows.map(([says, means, todo]) => (
        <View key={says} role="listitem" style={[line, { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xxl, rowGap: space.md, paddingVertical: space.xl }]}>
          <View style={{ flexBasis: sh.side, flexShrink: 1, alignItems: 'flex-start' }}>
            <View style={{ paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.fill }}>
              <ThemedText style={brandBodyBold}>{says}</ThemedText>
            </View>
          </View>
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.wide, gap: space.sm }}>
            <Marked text={means} muted />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Icon name="chevron" size="body" color={colors.secondaryLabel} />
              <Marked text={todo} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

function Grid({ block: { heads, rows, best }, family }: { block: Of<'table'> } & Look) {
  const lit = { backgroundColor: categoryColors[family].soft };
  const cell = { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs, paddingVertical: space.md } as const;
  // On the lit column the canvas's quiet colour would be the wrong one in dark mode.
  const dash = (i: number) => (i === best ? onSoft.secondaryLabel : colors.secondaryLabel);
  const label = { flex: 1.4, justifyContent: 'center', paddingRight: space.sm, paddingVertical: space.md } as const;
  return (
    <View role="table">
      <View role="row" style={{ flexDirection: 'row' }}>
        <View role="cell" style={label} />
        {heads.map((head, i) => (
          <OnSoft.Provider key={head} value={i === best}>
            <View role="columnheader" style={[cell, { justifyContent: 'flex-end' }, i === best ? [lit, { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl }] : null]}>
              <ThemedText variant="subhead" style={[brandBodyBold, { textAlign: 'center' }]}>
                {head}
              </ThemedText>
            </View>
          </OnSoft.Provider>
        ))}
      </View>
      {rows.map(([name, ...cells], n) => (
        <View key={name} role="row" style={[line, { flexDirection: 'row' }]}>
          <View role="rowheader" style={label}>
            <ThemedText style={brandBody}>{name}</ThemedText>
          </View>
          {cells.map((c, i) => (
            <OnSoft.Provider key={i} value={i === best}>
              <View role="cell" style={[cell, i === best ? [lit, n === rows.length - 1 ? { borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl } : null] : null]}>
                {c === '+' ? (
                  <Icon name="checked" size="button" color={i === best ? onSoft.label : siteStory.kinds[0].strong} label={t('partners.yes')} />
                ) : c === '-' ? (
                  <Icon name="minus" size="body" color={dash(i)} label={t('partners.no')} />
                ) : (
                  <Marked text={c} style={{ textAlign: 'center' }} />
                )}
              </View>
            </OnSoft.Provider>
          ))}
        </View>
      ))}
    </View>
  );
}

function Watch({ block }: { block: Of<'watch'> }) {
  return (
    <OnSoft.Provider value>
      <View role="note" style={{ flexDirection: 'row', gap: space.lg, padding: space.xl, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: categoryColors.yellow.soft }}>
        <Icon name={block.icon} size="button" color={onSoft.label} />
        <View style={{ flex: 1, gap: space.xs }}>
          <ThemedText variant="headline" accessibilityRole="header" aria-level={2} style={brandBodyBold}>
            {block.title}
          </ThemedText>
          <Marked text={block.text} />
        </View>
      </View>
    </OnSoft.Provider>
  );
}

// How high each month's bar is, as a share of the cap: more groups, then no more than that.
const MONTHS = [0.02, 0.2, 0.4, 0.6, 0.8, 1, 1, 1, 1, 1];

function Cap({ block, family }: { block: Of<'cap'> } & Look) {
  return (
    <View style={{ gap: space.md }}>
      <OnSoft.Provider value>
        <View role="img" aria-label={`${block.label}: ${block.title}`} style={{ padding: space.xl, gap: space.md, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: categoryColors[family].soft }}>
          <ThemedText style={brandBodyBold}>{block.label}</ThemedText>
          <View style={{ height: sh.bars, flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
            {MONTHS.map((share, i) => (
              <View key={i} {...m('help-bar', i)} style={{ flex: 1, height: sh.bars * sh.cap * share, borderTopLeftRadius: radius.sm, borderTopRightRadius: radius.sm, backgroundColor: categoryColors[family].strong }} />
            ))}
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: sh.bars * sh.cap, borderBottomWidth: 3, borderBottomColor: onSoft.label, paddingBottom: space.xs }}>
              <ThemedText style={brandBodyBold}>{block.cap}</ThemedText>
            </View>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <ThemedText style={brandBody}>{block.none}</ThemedText>
            <ThemedText style={brandBody}>{block.many}</ThemedText>
          </View>
        </View>
      </OnSoft.Provider>
      <ThemedText tone="secondaryLabel" style={brandBody}>
        {block.foot}
      </ThemedText>
    </View>
  );
}

function Notes({ block: { notes } }: { block: Of<'notes'> }) {
  return (
    <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xxxl, rowGap: space.xl }}>
      {notes.map(([question, answer]) => (
        <View key={question} role="listitem" style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.wide, gap: space.xs }}>
          <ThemedText variant="headline" accessibilityRole="header" aria-level={3} style={brandBodyBold}>
            {question}
          </ThemedText>
          <Marked text={answer} style={{ maxWidth: site.measure }} />
        </View>
      ))}
    </View>
  );
}

/** One block with its headline. */
export function Block({ block, family }: { block: HelpBlock } & Look) {
  // The warning carries its own headline.
  if (block.kind === 'watch') return <Watch block={block} />;
  return (
    <View style={{ gap: space.xl }}>
      <Title>{block.kind === 'notes' ? t('site.help.notes') : (block.title ?? t('site.help.steps'))}</Title>
      {block.kind === 'time' ? <Time block={block} family={family} /> : block.kind === 'steps' ? <Steps block={block} family={family} /> : block.kind === 'look' ? <Says block={block} /> : block.kind === 'table' ? <Grid block={block} family={family} /> : block.kind === 'cap' ? <Cap block={block} family={family} /> : <Notes block={block} />}
    </View>
  );
}
