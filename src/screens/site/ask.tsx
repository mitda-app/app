// The partner pages' form (docs/tech/SITE.md "The lead flow"): one question at a time on one card. The first ones are
// answered with a tap, the address comes last, when most of the way is behind them (owner, 2026-12-22: an address alone
// "tells us nothing"). What was tapped goes along as plain lines of text, as the visitor read them.
import { isEmail } from '@convex/lib/waitlist';
import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { MailTypo, useMailTypo } from '@/components/mail-typo';
import { Resize, Swap } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { brandBody, brandBodyBold, brandSurface, control, onSoft, radius, siteAsk, spring, type icons, space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { errorCode } from '@/utils/manage-error';

import { note, type Answers, type AskStep } from './ask-note';
import { Pill } from './venue-search';

export const SERVER: Record<string, string> = {
  'bad email': 'auth.errorEmail',
  'disposable email': 'auth.errorDisposable',
  'rate limited': 'auth.errorTooMany',
  'too many requests': 'auth.errorTooMany',
  'already claimed': 'site.venues.start.errors.claimed',
};
const a = (key: string, vars?: object) => t(`partners.ask.${key}`, vars);
const ICONS: Record<string, keyof typeof icons> = {
  drink: 'alcoholFree', food: 'catSnack', goodie: 'thanks',
  known: 'eye', taste: 'thumbUp', places: 'store', young: 'group',
  test: 'flask', some: 'crew', many: 'group', open: 'help',
  now: 'bolt', soon: 'calendar', later: 'time', occasion: 'catParty',
  music: 'catMusic', culture: 'catTheater', games: 'catQuiz', sport: 'catSport', market: 'catMarket', other: 'more',
  once: 'calendar', sometimes: 'shuffle', monthly: 'repeat', weekly: 'repeat',
  own: 'home', changing: 'directions', outside: 'catPark',
  owner: 'store', lead: 'settings', team: 'person', marketing: 'chart',
  round: 'catBar', table: 'catRestaurant', snack: 'catSnack', entry: 'tickets', listing: 'edit',
};
const INPUTS: Record<string, TextInputProps> = {
  email: { inputMode: 'email', keyboardType: 'email-address', autoComplete: 'email', autoCapitalize: 'none', autoCorrect: false },
  phone: { inputMode: 'tel', keyboardType: 'phone-pad', autoComplete: 'tel', maxLength: 40 },
  name: { autoComplete: 'name', maxLength: 80 },
  brand: { autoComplete: 'organization', maxLength: 60 },
  organizer: { autoComplete: 'organization', maxLength: 80 },
  venue: { autoComplete: 'organization', maxLength: 80 },
  where: { autoComplete: 'street-address', maxLength: 200 },
  event: { maxLength: 80 },
};
/** Honeypot: off screen and out of the tab order, so only a bot fills it (convex/requests.ts). */
export const Trap = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
  <TextInput value={value} onChangeText={onChange} aria-hidden tabIndex={-1} autoComplete="off" {...({ name: 'website' } as object)} style={{ position: 'absolute', left: -10_000, width: 1, height: 1, opacity: 0 }} />
);
const PAUSE = 260; // ms the tapped answer stays lit before the next question comes

/** What `send` gets: the typed fields, the taps, and everything that has no field of its own as lines of text. */
type Sent = { form: Record<string, string>; picked: Answers; note: string; website?: string };

/**
 * `flow`: the texts under `partners.ask.<flow>`. `start`: answers and fields the page knows already. `onPick`: the page
 * follows an answer. `onField`: and a typed field. `send` stores it; when it is through, the card says what happens next.
 */
export function Ask({ flow, steps, start, fields, onPick, onField, send }: { flow: 'brand' | 'org' | 'place'; steps: readonly AskStep[]; start?: Answers; fields?: Record<string, string>; onPick?: (step: string, option: string) => void; onField?: (id: string, value: string) => void; send: (sent: Sent) => Promise<unknown> }) {
  const f = (key: string, vars?: object) => a(`${flow}.${key}`, vars);
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<Answers>({});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [trap, setTrap] = useState('');
  const [shown, setShown] = useState(false); // field errors only after the first try
  const [done, setDone] = useState(false);
  const next = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { busy, error, run } = useRun((e) => t(SERVER[errorCode(e)] ?? 'site.venues.start.error'));

  // What the page knows holds until it is answered here.
  const answers = { ...start, ...picked };
  const form: Record<string, string> = { ...fields, ...typed };
  const type = (id: string, value: string) => {
    setTyped((s) => ({ ...s, [id]: value }));
    onField?.(id, value);
  };
  const typo = useMailTypo(form.email ?? '', (v) => type('email', v));
  const step = steps[at];
  const has = answers[step.id] ?? [];
  const last = at === steps.length - 1;
  const bad = (id: string) => (id === 'email' ? !isEmail((form.email ?? '').trim().toLowerCase()) : (form[id] ?? '').trim().length < 2);
  const missing = 'fields' in step ? step.fields.filter((x) => !x.optional && bad(x.id)) : [];

  const go = (to: number) => {
    clearTimeout(next.current);
    setShown(false);
    setAt(to);
  };
  const pick = (option: string) => {
    if (!('options' in step)) return;
    haptic.select();
    const now = answers[step.id] ?? [];
    setPicked((p) => ({ ...p, [step.id]: step.multi ? (now.includes(option) ? now.filter((o) => o !== option) : [...now, option]) : [option] }));
    onPick?.(step.id, option);
    if (step.multi) return;
    clearTimeout(next.current);
    next.current = setTimeout(() => go(at + 1), PAUSE);
  };
  const forward = async () => {
    if (busy) return;
    if (missing.length) {
      setShown(true);
      return haptic.error();
    }
    if ('fields' in step && step.fields.some((x) => x.id === 'email') && typo.held()) return;
    haptic.tap();
    if (!last) return go(at + 1);
    const lines = note(steps, answers, form, { question: (id) => f(`${id}.q`), option: (id, o) => f(`${id}.${o}`), field: (id) => a(`fields.${id}`) });
    if (await run(() => send({ form, picked: answers, note: lines, website: trap || undefined }))) setDone(true);
  };

  return (
    <OnSoft.Provider value>
      <View style={{ width: '100%', maxWidth: siteAsk.width, alignSelf: 'center', borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: brandSurface.cardSelected, overflow: 'hidden' }}>
        <Resize>
          <Swap id={done ? 'done' : at} style={{ padding: space.xl, gap: space.lg }}>
            {done ? (
              <After title={a('sent')} body={f('sent', { email: (form.email ?? '').trim() })} steps={['one', 'two', 'three'].map((n) => f(`after.${n}`))} />
            ) : (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: control.md }}>
                  {at ? (
                    <Touchable accessibilityRole="button" accessibilityLabel={a('back')} onPress={() => go(at - 1)} style={{ width: control.md, height: control.md, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: onSoft.fill }}>
                      <Icon name="back" size="body" color={onSoft.label} />
                    </Touchable>
                  ) : null}
                  <Progress part={(at + 1) / steps.length} label={a('progress', { n: at + 1, of: steps.length })} />
                </View>
                <View style={{ gap: space.xs }}>
                  <ThemedText variant="display" accessibilityRole="header" aria-level={3} accessibilityLiveRegion="polite" style={siteAsk.question}>
                    {f(`${step.id}.q`)}
                  </ThemedText>
                  {'options' in step && step.multi ? (
                    <ThemedText variant="subhead" tone="secondaryLabel" style={brandBody}>
                      {a('multi')}
                    </ThemedText>
                  ) : null}
                </View>

                {'options' in step ? (
                  <View role={step.multi ? 'group' : 'radiogroup'} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                    {step.options.map((o) => (
                      <Option key={o} label={f(`${step.id}.${o}`)} icon={ICONS[o]} on={has.includes(o)} multi={step.multi} small={step.small} row={step.options.length === 3} onPress={() => pick(o)} />
                    ))}
                  </View>
                ) : (
                  <View style={{ gap: space.md }}>
                    {step.fields.map((x, i) => {
                      const wrong = shown && missing.includes(x);
                      return (
                        <View key={x.id} style={{ gap: space.xs }}>
                          <ThemedText variant="subhead" style={brandBodyBold}>
                            {a(`fields.${x.id}`)}
                            {/* design-ok: a span of the label in the quiet tone */}
                            {x.optional ? <ThemedText variant="subhead" tone="secondaryLabel" style={brandBody}>{`  ${a('optional')}`}</ThemedText> : null}
                          </ThemedText>
                          <Pill
                            tone="card"
                            label={a(`fields.${x.id}`)}
                            value={form[x.id] ?? ''}
                            onChangeText={(v) => type(x.id, v)}
                            placeholder={a(`hints.${x.id}`, { defaultValue: '' })}
                            aria-invalid={wrong}
                            autoFocus={at > 0 && i === 0}
                            maxLength={200}
                            enterKeyHint={last ? 'send' : 'next'}
                            onSubmitEditing={forward}
                            {...INPUTS[x.id]}
                          />
                          {x.id === 'email' ? <MailTypo typo={typo} color={onSoft.label as string} /> : null}
                          {wrong ? <StatusLine text={x.id === 'email' ? t('site.venues.start.errors.email') : a('need')} error /> : null}
                        </View>
                      );
                    })}
                  </View>
                )}

                {last ? <Trap value={trap} onChange={setTrap} /> : null}
                <StatusLine text={error} error />
                {/* One tap answers a single choice, so its step needs no button until it has an answer, only a way past it. */}
                {'options' in step && !step.multi && !has.length ? (
                  <Skip label={a('skip')} onPress={() => go(at + 1)} />
                ) : (
                  <Button
                    label={last ? f('cta') : 'options' in step && !has.length ? a('skip') : a('next')}
                    variant={'options' in step && !has.length ? 'tonal' : 'filled'}
                    onPress={forward}
                    busy={busy}
                    style={{ minHeight: control.lg }}
                  />
                )}
                {last ? (
                  // Art. 13 DSGVO: the privacy text where the address is given (docs/tech/LEGAL.md).
                  <ThemedText variant="subhead" tone="secondaryLabel" style={brandBody}>
                    {f('fine')}{' '}
                    <Link href="/legal/privacy" style={{ textDecorationLine: 'underline' }}>
                      {t('site.venues.start.privacy')}
                    </Link>
                  </ThemedText>
                ) : null}
              </>
            )}
          </Swap>
        </Resize>
      </View>
    </OnSoft.Provider>
  );
}

function Progress({ part, label }: { part: number; label: string }) {
  const bar = useAnimatedStyle(() => ({ width: withSpring(`${part * 100}%` as `${number}%`, spring.default) }));
  return (
    <>
      <View aria-hidden style={{ flex: 1, height: siteAsk.bar, borderRadius: radius.full, backgroundColor: onSoft.fill, overflow: 'hidden' }}>
        <Animated.View style={[{ height: '100%', borderRadius: radius.full, backgroundColor: brandSurface.blue }, bar]} />
      </View>
      <ThemedText variant="subhead" tone="secondaryLabel" style={[brandBodyBold, { fontVariant: ['tabular-nums'] }]}>
        {label}
      </ThemedText>
    </>
  );
}

/** One answer. `small`: a short word (a weekday), several in a row. `row`: three stand under each other. */
function Option({ label, icon, on, multi, small, row, onPress }: { label: string; icon?: keyof typeof icons; on: boolean; multi?: boolean; small?: boolean; row?: boolean; onPress: () => void }) {
  const fg = on ? brandSurface.onInk : onSoft.label;
  return (
    <Touchable
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={{
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: small ? siteAsk.small : row ? '100%' : siteAsk.option,
        minHeight: siteAsk.row,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: small ? 'center' : 'flex-start',
        gap: space.md,
        paddingVertical: space.sm,
        paddingHorizontal: small ? space.xs : space.lg,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        backgroundColor: on ? brandSurface.ink : onSoft.fill,
      }}>
      {icon ? <Icon name={icon} size="body" color={fg} /> : null}
      <ThemedText style={[brandBodyBold, { color: fg }, small ? null : { flex: 1 }]}>{label}</ThemedText>
      {small ? null : <Icon name={on ? 'checked' : 'unchecked'} size="body" color={on ? fg : onSoft.secondaryLabel} />}
    </Touchable>
  );
}

const Skip = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Touchable accessibilityRole="button" onPress={onPress} style={{ alignSelf: 'center', minHeight: control.md, justifyContent: 'center', paddingHorizontal: space.md }}>
    <ThemedText variant="label" tone="secondaryLabel" style={brandBodyBold}>
      {label}
    </ThemedText>
  </Touchable>
);

/** Sent: what comes now, in three steps. */
function After({ title, body, steps }: { title: string; body: string; steps: readonly string[] }) {
  return (
    <>
      <View style={{ width: control.lg, height: control.lg, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: brandSurface.ink }}>
        <Icon name="check" size="button" color={brandSurface.onInk} />
      </View>
      <View style={{ gap: space.xs }}>
        <ThemedText variant="display" accessibilityRole="header" aria-level={3} accessibilityLiveRegion="polite" style={siteAsk.question}>
          {title}
        </ThemedText>
        <ThemedText tone="secondaryLabel" style={brandBody}>
          {body}
        </ThemedText>
      </View>
      {steps.map((s, i) => (
        <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ width: control.sm, height: control.sm, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: onSoft.fill }}>
            <ThemedText variant="subhead" style={brandBodyBold}>
              {i + 1}
            </ThemedText>
          </View>
          <ThemedText style={[brandBody, { flex: 1 }]}>{s}</ThemedText>
        </View>
      ))}
    </>
  );
}
