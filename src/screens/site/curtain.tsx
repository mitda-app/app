// The curtain over the brand's pages (/hello and under it, /about, /for-places and under it), web only.
// A document's first page opens behind the splash: the poster and the hand alone (in the server's HTML, so it stands
// from the first paint). Once the script and the pictures are there the hand hops onto the i and the letters spring out
// (one second); then the poster fades and the wordmark flies onto the nav's own, where it stays. Nothing cuts.
// A later page of the same visit opens behind a short one: a waving hand, and up it goes. Going back shows none: that
// page is still mounted. CSS does the moving (motion.tsx) and fades the splash if the script never comes.
// Reduce Motion: no curtain at all.
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';

import { useHydrated } from '@/components/motion';
import { WavingHand } from '@/components/waving-hand';
import { muteHello, WavingWordmark } from '@/components/waving-wordmark';
import { siteMotion } from '@/constants/theme';

import { m } from './motion';

const web = process.env.EXPO_OS === 'web';
const { mark, lift, hand, hold, giveUp } = siteMotion.curtain;

// A page of this document has opened: the next one swaps instead of splashing.
let opened = false;

/** Both colour versions, like every picture on a poster: it cannot take the phase's colour. */
function ByPhase({ children }: { children: (scheme: 'light' | 'dark') => ReactNode }) {
  return (
    <>
      <View {...m('day')}>{children('light')}</View>
      <View {...m('night')}>{children('dark')}</View>
    </>
  );
}

/** Where the splash's wordmark has to go to lie exactly on the nav's: a CSS transform, or nothing if there is no nav mark. */
function ontoNav(el: HTMLElement) {
  const home = [...document.querySelectorAll<HTMLElement>('[data-mark=home]')].map((e) => e.getBoundingClientRect()).find((r) => r.width > 0);
  if (!home) return undefined;
  const from = el.getBoundingClientRect();
  const grown = new DOMMatrix(getComputedStyle(el).transform).a; // the window's own scale of the mark (wide screens)
  const [dx, dy] = [home.left + home.width / 2 - (from.left + from.width / 2), home.top + home.height / 2 - (from.top + from.height / 2)];
  return `translate(${dx}px, ${dy}px) scale(${(grown * home.width) / from.width})`;
}

export function Curtain() {
  // The server and the document's first render: the splash (the same markup, so hydration keeps it).
  const [kind] = useState(() => (opened ? 'swap' : 'splash'));
  // Still in the server's HTML and while it hydrates; it plays from the first client render.
  const play = useHydrated() ? 1 : 0;
  // The splash leaving: its wordmark flying onto the nav's (`to`), or, tapped away mid-move, the whole of it fading.
  const [leave, setLeave] = useState<{ to?: string } | null>(null);
  const [gone, setGone] = useState(false);
  const flying = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    opened = true;
    if (kind === 'swap') {
      const done = setTimeout(() => setGone(true), hold + lift);
      return () => clearTimeout(done);
    }
    muteHello();
    // Reduce Motion: the CSS hides the splash and its mark never lands, so the nav's own must stay in sight.
    if (!web || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // The nav's own wordmark waits out of sight: the splash's lands in its place, and two would show double on the way.
    const root = document.documentElement;
    root.dataset.splash = '1';
    const show = () => delete root.dataset.splash;
    // The CSS fades the splash after `giveUp` if the hello never plays: the nav's mark comes back with it. Leaving the page shows it too.
    const late = setTimeout(show, giveUp);
    return () => {
      clearTimeout(late);
      show();
    };
  }, [kind]);
  useEffect(() => {
    if (!leave) return;
    const show = () => delete document.documentElement.dataset.splash;
    if (!leave.to) show(); // fading as a whole: the nav's mark comes up under it
    const done = setTimeout(() => {
      show();
      setGone(true);
    }, lift);
    return () => clearTimeout(done);
  }, [leave]);
  if (!web || gone) return null;
  if (kind === 'swap') {
    return (
      <View aria-hidden {...m('swap')}>
        <ByPhase>{(scheme) => <WavingHand size={hand} wave={play} scheme={scheme} />}</ByPhase>
      </View>
    );
  }
  const land = () => setLeave((was) => was ?? { to: ontoNav(flying.current as unknown as HTMLElement) });
  return (
    // A tap fades it at once: nobody has to watch it.
    <View aria-hidden onPointerDown={() => setLeave((was) => was ?? {})} {...m('splash', leave ? (leave.to ? 1 : 2) : 0)}>
      <View {...m('splash-bg')} />
      <View ref={flying} {...m('splash-mark')} style={leave?.to ? ({ transform: leave.to } as object) : null}>
        <ByPhase>{(scheme) => <WavingWordmark size={mark} wave={play} kind="splash" scheme={scheme} onDone={land} />}</ByPhase>
      </View>
    </View>
  );
}
