// How every page of the site's story ends (docs/tech/SITE.md "The ending"): the wordmark hops in alone, as on the
// site's splash (curtain.tsx), lifts away, and then the page's last question has the place. Drawn from the hand's rig
// (assets/motion/hand.json): the app's film has 240 px frames and is soft at this size.
import { useEffect, useRef, useState, type ReactNode } from 'react';

import rig from '@/assets/motion/hand.json';
import motion from '@/assets/motion/wordmark.json';
import { brandPalette } from '@/constants/palette';
import { brandSurface } from '@/constants/theme';

import { calm } from '../motion';

const FRAME = 1000 / motion.fps;
const HOLD = 600; // ms the finished wordmark stands before it goes
const LETTERS = ['m', 't', 'd', 'a'] as const;
const [FX, FY] = motion.foot;
const [WX, WY] = rig.wrist;
type Track = number | number[];

const at = (track: Track, f: number) => (typeof track === 'number' ? track : track[Math.min(f, track.length - 1)]);
const n = (v: number) => v.toFixed(1);

/** The hand's outline at a frame of its wave: every point turned round its finger's bone; the palm stands. */
function outline(f: number) {
  const p = rig.points.map(([bone, ...xy]) => {
    if (bone < 0) return xy;
    const [bx, by] = rig.bones[bone];
    const a = rig.fingers[bone][f];
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return [0, 2, 4].flatMap((i) => [bx + (xy[i] - bx) * c - (xy[i + 1] - by) * s, by + (xy[i] - bx) * s + (xy[i + 1] - by) * c]);
  });
  return `M${n(p[0][0])} ${n(p[0][1])}${p.map((from, i) => ((to) => `C${[from[4], from[5], to[2], to[3], to[0], to[1]].map(n).join(' ')}`)(p[(i + 1) % p.length])).join('')}Z`;
}
/** A streak of the swing: an arc round the wrist, from the top, clockwise. */
function arc(f: number, r: number, back = 0) {
  const [a, b] = rig.streak.map((s) => s[f] * Math.PI * 2 - Math.PI / 2 - back);
  return b - a < 0.002 ? '' : `M${n(Math.cos(a) * r)} ${n(Math.sin(a) * r)}A${r} ${r} 0 0 1 ${n(Math.cos(b) * r)} ${n(Math.sin(b) * r)}`;
}

/**
 * The hand waves alone, hops onto the i, and the letters spring out from behind it, once it is in sight: one second.
 * Then it lifts away (css `.off`) and `onGone` is called. Reduce Motion, or already scrolled past: gone at once.
 * Without `onGone` it stays: it plays once and is part of the line it stands in (Reduce Motion: finished from the start).
 */
export function Mark({ scheme, color, onGone }: { scheme: 'light' | 'dark'; /** The letters', where they are part of a line. */ color?: string; onGone?: () => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  });
  useEffect(() => {
    const el = svg.current!;
    const part = (name: string) => el.querySelector<SVGElement>(`[data-p=${name}]`)!;
    const set = (name: string, transform: string) => part(name).setAttribute('transform', transform);
    const draw = (f: number) => {
      const m = motion.splash;
      for (const l of LETTERS) {
        const k = m[l];
        const home = motion.wave[l].x;
        set(l, `translate(${at(k.x, f)} ${FY}) rotate(${(at(k.turn, f) * 180) / Math.PI}) scale(${at(k.size, f)}) translate(${-home} ${-FY})`);
        part(l).setAttribute('opacity', String(at(k.show, f)));
      }
      set('i', `translate(${FX} ${FY}) rotate(${(at(m.iTurn, f) * 180) / Math.PI})`);
      set('stem', `scale(1 ${at(m.stemGrow, f)}) translate(${-FX} ${-FY})`);
      part('stem').setAttribute('opacity', String(at(m.stemShow, f)));
      const h = Math.min(at(m.handFrame, f), motion.handFrames - 1);
      set('hand', `translate(${at(m.handX, f)} ${at(m.handY, f)}) scale(${at(m.handSize, f)}) translate(${WX} ${WY})`);
      set('swing', `rotate(${(rig.swing[h] * 180) / Math.PI})`);
      part('swing').setAttribute('d', outline(h));
      part('outer').setAttribute('d', arc(h, 334.8));
      part('inner').setAttribute('d', arc(h, 289.4, 0.06545));
    };
    let raf = 0;
    const end = motion.splash.frames - 1;
    if (calm()) {
      draw(end);
      gone.current?.();
      return;
    }
    draw(0);
    let hold: ReturnType<typeof setTimeout>;
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        seen.disconnect();
        const start = performance.now();
        const step = (now: number) => {
          const f = Math.min(end, Math.max(0, Math.round((now - start) / FRAME)));
          draw(f);
          if (f < end) raf = requestAnimationFrame(step);
          else if (gone.current)
            hold = setTimeout(() => {
              el.classList.add('off');
              hold = setTimeout(() => gone.current?.(), 320);
            }, HOLD);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.7 },
    );
    seen.observe(el);
    // Jumped past it (the End key): nothing may wait for a mark nobody sees.
    const passed = new IntersectionObserver(() => el.getBoundingClientRect().bottom < 0 && gone.current?.(), { threshold: [0, 0.25, 0.5, 0.75, 1] });
    passed.observe(el.parentElement!);
    return () => {
      seen.disconnect();
      passed.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(hold);
    };
  }, []);
  const ink = color ?? (scheme === 'dark' ? brandSurface.flamingo : brandSurface.ink);
  const blue = brandPalette[scheme].accent;
  return (
    <svg ref={svg} className="mark" viewBox={`0 0 ${motion.width} ${motion.height}`} role="img" aria-label="mitda">
      {LETTERS.map((l) => (
        <path key={l} data-p={l} d={rig.letters[l]} fill={ink} />
      ))}
      <g data-p="i">
        <path data-p="stem" d={rig.letters.i} fill={ink} />
        <g data-p="hand">
          <path data-p="swing" fill={blue} />
          <path data-p="outer" fill="none" stroke={blue} strokeWidth="23.6" strokeLinecap="round" />
          <path data-p="inner" fill="none" stroke={blue} strokeWidth="23.6" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

/**
 * The last section of a page: the wordmark, then `children`. Whoever comes by the page's button lands in the form
 * (`jumpTo` focuses it) and does not wait for the wordmark; nor does the keyboard.
 */
export function Ending({ id, className, scheme = 'light', children }: { id?: string; className: string; /** The wordmark's version for the section's ground. */ scheme?: 'light' | 'dark'; children: ReactNode }) {
  const [asked, setAsked] = useState(false);
  return (
    <section id={id} className={`end curtain sheet ${className}${asked ? ' asked' : ''}`} onFocusCapture={() => setAsked(true)}>
      {asked ? null : <Mark scheme={scheme} onGone={() => setAsked(true)} />}
      <div>{children}</div>
    </section>
  );
}
