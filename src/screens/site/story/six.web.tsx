import { useEffect, useRef, useState } from 'react';

import { Icon } from '@/components/icon';
import { brandSurface, iconSize } from '@/constants/theme';
import { t } from '@/i18n';

import { calm } from '../motion';
import { Marked } from './kit.web';
import { Mark } from './mark.web';
import { scrollerOf } from './scroll';
import { board, type Doing, type Over, type Scene } from './six-scene';
import { aim, BEATS, CALL, FIDGETS, fidgetsOf } from './six-story';

const LINES = ['want', 'where', 'sofa', 'knows', 'out'] as const;
const WAYS = ['catMusic', 'catMarket', 'catBar'] as const; // what the three ways lead to, in the order of six-scene.ts
// How the story goes to the chapter the scroll asks for: `PACE` of its clock per second (faster when it is chapters behind),
// setting off and arriving softly.
const [PACE, CHAPTER, EASE, GRIP] = [0.46, 0.8, 2.8, 11.2];
const SHARPEST = 2; // device pixels per px, at most
const PIXELS = 3e6; // and in all: a big sharp screen would cost a small graphics card too much
const SLOW = 34; // ms: frames this long are too much for this device
const PAUSE = [900, 2200]; // ms between two small things a friend does while nobody scrolls: at least, and at random on top

/**
 * The evening everyone knows as the board game everyone knows (owner, 2026-12-29): it starts with one friend, ends on a sofa,
 * and with the six mitda lights the way for all four. A short scroll asks for the next chapter, which then plays in its own
 * time; while it rests, now and then one of them does something small. six-story.ts is the story, six-scene.ts draws it live.
 * The lines and the icons are the page's own. Where a browser cannot draw it, the lines are the section.
 */
export function Six() {
  const box = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<'' | 'ready' | 'flat'>('');
  const [arrived, setArrived] = useState(false); // at the last line, for the first time

  useEffect(() => {
    const [el, art] = [box.current!, canvas.current!];
    const scroller = scrollerOf(el);
    const heading = el.querySelector('h2')!;
    const lines = [...el.querySelectorAll<HTMLElement>('.says')];
    const icons = [...el.querySelectorAll<HTMLElement>('.ic')];
    let scene: Scene | null = null;
    let gone = false;
    let frame = 0;
    let [at, speed, last, slow, quality] = [0, 0, 0, 0, 1];
    let shown = -1;
    let idle: Over['idle'] = [];
    let pin = false;
    let called = false; // the pin was the last to do something
    let doing: (Doing & { since: number }) | null = null;
    let pause: ReturnType<typeof setTimeout>;

    /** The moment of the story the scroll asks for. */
    const goal = () => {
      const p = scroller.getBoundingClientRect();
      return aim((p.top - el.getBoundingClientRect().top) / p.height);
    };
    const inSight = () => {
      const r = el.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight;
    };
    const paint = (ms = 1000) => {
      // Reduced motion: no ride. Each line is a still, and the next one fades in.
      const y = calm() ? BEATS.reduce((a, b) => (Math.abs(b - at) < Math.abs(a - at) ? b : a)) : at;
      if (!scene || (y === shown && !doing)) return;
      if (calm() && shown >= 0) art.parentElement!.animate([{ opacity: 0 }, { opacity: 1 }], 220);
      const over = scene.draw(y, doing, calm() ? Infinity : ms); // a still has no motion blur
      shown = y;
      ({ idle, pin } = over);
      heading.classList.toggle('late', over.dark);
      heading.style.fontSize = `${over.type}px`;
      heading.style.setProperty('--y', `${over.line}px`);
      over.lines.forEach(([seen, off], i) => {
        lines[i].style.opacity = String(seen);
        lines[i].style.transform = `translateY(calc(-50% + ${off * 0.35}em))`;
        lines[i].classList.toggle('on', seen > 0.85);
      });
      // Lying on the table: a little flat, as big as its field.
      over.icons.forEach((q, i) => {
        icons[i].style.transform = `translate(${q.x}px,${q.y}px) translate(-50%,-50%) scale(${(over.field * 0.95) / iconSize.art},${(over.field * 0.78) / iconSize.art})`;
        icons[i].style.opacity = String(q.seen);
      });
      if (over.lines[4][0] > 0.5) setArrived(true);
    };
    const size = () => {
      scene?.size(art.clientWidth, art.clientHeight, Math.min(SHARPEST, devicePixelRatio, Math.sqrt(PIXELS / (art.clientWidth * art.clientHeight))) * quality);
      shown = -1;
    };
    /** After a while at rest, one of those in sight does something small; once the pin stands, every other time it is the pin. */
    const rest = () => {
      clearTimeout(pause);
      if (calm()) return;
      pause = setTimeout(() => {
        if (!idle.length || !inSight()) return; // the next scroll starts it again
        called = pin && !called;
        if (called) {
          doing = { who: 0, what: 'call', side: 0, at: 0, since: performance.now() };
          return run();
        }
        const { who, bored } = idle[Math.floor(Math.random() * idle.length)];
        const some = fidgetsOf(bored);
        doing = { who, what: some[Math.floor(Math.random() * some.length)], side: Math.random() < 0.5 ? -1 : 1, at: 0, since: performance.now() };
        run();
      }, PAUSE[0] + Math.random() * PAUSE[1]);
    };
    const tick = (now: number) => {
      const real = now - last;
      // Once the pin has hopped only the slow, faint wave is left: every other frame is enough.
      const half = doing?.what === 'call' && doing.at > 0.35 && speed === 0;
      if (half && real < 28) {
        frame = requestAnimationFrame(tick);
        return;
      }
      last = now;
      slow = real > SLOW * (half ? 2 : 1) ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 12 && quality > 0.5) {
        [quality, slow] = [quality * 0.8, 0];
        size();
      }
      const to = goal();
      const dt = Math.min(0.05, real / 1000);
      const most = PACE * Math.max(1, (Math.abs(to - at) / CHAPTER) * 3 - 2);
      speed += (Math.min(most, Math.max(-most, (to - at) * EASE)) - speed) * (1 - Math.exp(-GRIP * dt));
      at += speed * dt;
      const there = calm() || !inSight() || (Math.abs(at - to) < 0.0005 && Math.abs(speed) < 0.003);
      if (there) [at, speed] = [to, 0];
      if (doing) doing.at = Math.min(1, Math.max(0, now - doing.since) / (doing.what === 'call' ? CALL : FIDGETS[doing.what]));
      paint(real);
      if (doing?.at === 1) doing = null; // it ends at rest: nothing is left to paint
      frame = there && !doing ? 0 : requestAnimationFrame(tick);
      if (!frame) rest();
    };
    const run = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      clearTimeout(pause);
      if (scene && goal() !== at) run();
      else rest();
    };
    const flat = () => {
      cancelAnimationFrame(frame);
      clearTimeout(pause);
      scene = null;
      if (!gone) setState('flat');
    };

    const watch = new ResizeObserver(() => {
      size();
      at = goal();
      paint();
      rest();
    });
    const start = async () => {
      if (gone) return;
      const made = await board(art).catch(() => null);
      if (gone) return made?.drop();
      if (!made) return flat();
      scene = made;
      watch.observe(art);
      setState('ready');
    };
    // Once the page has settled: the hero comes first. Safari has no idle callback.
    if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 1500 });
    else setTimeout(start, 600);
    art.addEventListener('webglcontextlost', flat);
    scroller.addEventListener('scroll', wake, { passive: true });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      clearTimeout(pause);
      watch.disconnect();
      art.removeEventListener('webglcontextlost', flat);
      scroller.removeEventListener('scroll', wake);
      scene?.drop();
    };
  }, []);

  return (
    <section ref={box} className={`six sheet ${state}`}>
      <div>
        <canvas ref={canvas} aria-hidden="true" />
        <div aria-hidden="true">
          {WAYS.map((name) => (
            <span key={name} className="ic">
              <Icon name={name} size="art" color={brandSurface.ink} />
            </span>
          ))}
        </div>
        <h2>
          {LINES.map((key) => (
            <span key={key} className="says">
              <Marked text={t(`site.hello.lines.${key}`)} mark={(w) => (key !== 'out' ? <mark>{w}</mark> : arrived && state === 'ready' ? <Mark scheme="dark" color="currentColor" /> : <span className="wait">{w}</span>)} />{' '}
            </span>
          ))}
        </h2>
      </div>
    </section>
  );
}
