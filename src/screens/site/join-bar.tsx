// The site's sticky action (the start page before launch, /for-places) (docs/tech/SITE.md): once the hero's waitlist is scrolled away, a pill
// at the bottom of the window takes the visitor to the closing one. Gone again while either form is in view. Web only.
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { brandBodyBold, brandSurface, radius, shadow, site, siteMotion as sm, space } from '@/constants/theme';
import { t } from '@/i18n';

import { Css } from './motion';

const web = process.env.EXPO_OS === 'web';
// Hidden: past its inline transform, and its children too. Unseen in place it swallowed the clicks of what stands under it.
const CSS = `
[data-m=join-bar]{transition:transform ${sm.bar}ms ${sm.out},opacity ${sm.barFade}ms linear}
[data-m=join-bar][data-on=false]{transform:translate(-50%,calc(100% + ${space.xl}px))!important;opacity:0}
[data-m=join-bar][data-on=false],[data-m=join-bar][data-on=false] *{pointer-events:none!important}
@media (max-width:${site.measure}px){[data-m=join-bar]{padding-left:${space.xs}px!important}[data-m=join-text]{display:none}}
@media (prefers-reduced-motion:reduce){[data-m=join-bar]{transition:opacity ${sm.barFade}ms linear}[data-m=join-bar][data-on=false]{transform:translateX(-50%)!important}}
`;

/** Scrolls the form with this `nativeID` into view and puts the focus on its first field or answer. Web only. */
export function jumpTo(id: string) {
  if (!web) return;
  const form = document.getElementById(id);
  // A form taller than the window starts at its top; centred, its question would be out of sight.
  form?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: form.offsetHeight > innerHeight ? 'start' : 'center' });
  form?.querySelector<HTMLElement>('input,button,[tabindex="0"]')?.focus({ preventScroll: true });
}

/**
 * `top` / `bottom`: the `nativeID`s of the hero's and the closing's action. Default: the waitlist, and the pill jumps to
 * the closing form. `/for-places` passes its own words and action (the join form). Without `top` the pill is there from
 * the start, until `bottom` comes into view (a list's page: its action sits at the end on a phone).
 */
export function JoinBar({ top, bottom, text, cta, onPress }: { top?: string; bottom: string; text?: string; cta?: string; onPress?: () => void }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!web) return;
    const a = top ? document.getElementById(top) : null;
    const b = document.getElementById(bottom);
    if ((top && !a) || !b) return;
    let past = !a;
    let near = false;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === a) past = !e.isIntersecting && e.boundingClientRect.bottom < 0;
        else near = e.isIntersecting || e.boundingClientRect.top < 0;
      }
      setOn(past && !near);
    });
    if (a) io.observe(a);
    io.observe(b);
    return () => io.disconnect();
  }, [top, bottom]);
  if (!web) return null;

  const jump = () => jumpTo(bottom);
  return (
    <View
      {...({ dataSet: { m: 'join-bar', on } } as object)}
      aria-hidden={!on}
      style={{
        position: 'absolute',
        left: '50%',
        bottom: space.lg,
        transform: [{ translateX: '-50%' }],
        zIndex: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        maxWidth: `calc(100% - ${space.lg * 2}px)` as unknown as number,
        padding: space.xs,
        paddingLeft: space.lg,
        borderRadius: radius.full,
        backgroundColor: brandSurface.ink,
        boxShadow: shadow.floating,
      }}>
      <Css css={CSS} />
      <ThemedText variant="subhead" numberOfLines={1} {...({ dataSet: { m: 'join-text' } } as object)} style={[brandBodyBold, { flexShrink: 1, color: brandSurface.onInk }]}>
        {text ?? t('site.wait.bar')}
      </ThemedText>
      <Button label={cta ?? t('site.wait.cta')} onPress={onPress ?? jump} {...(on ? null : { disabled: true })} />
    </View>
  );
}
