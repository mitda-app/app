// What the scroll does on the partner pages (docs/tech/SITE.md "The partner pages"). One listener on the page's scroller
// writes variables and classes onto the markup, never React state, so a scroll renders nothing. Everything is a ratio of
// two rects: the picture moves exactly as far as the hand does. Web only.
import { siteStory } from '@/constants/theme';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const all = (root: Element, s: string) => [...root.querySelectorAll<HTMLElement>(s)];

/** The page's own scroller (SitePage's ScrollView), not the window. */
export function scrollerOf(el: HTMLElement) {
  let p: HTMLElement | null = el.parentElement;
  while (p && !/auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement;
  return p ?? document.documentElement;
}

const PULL = 4.5; // the evening's spring, per second: most of the way in half a second

/** What time it is `p` lines into the evening: it stands while a line is read and runs in between. */
function paint(s: HTMLElement, beats: HTMLElement[], p: number) {
  const from = Math.min(beats.length - 2, Math.floor(p));
  const times = beats.map((x) => x.dataset.at!.split(':').reduce((h, m) => h * 60 + Number(m), 0));
  const [a, b] = [times[from], times[from + 1]];
  const exact = a + (b - a) * clamp((p - from - 0.22) / 0.56);
  const now = Math.round(exact);
  s.style.setProperty('--t', String((exact - times[0]) / (times[2] - times[0])));
  s.style.setProperty('--d', String(clamp((p - beats.length + 1.8) / 0.6)));
  s.style.setProperty('--h', `${exact / 2}deg`);
  s.style.setProperty('--m', `${exact * 6}deg`);
  const time = [Math.floor(now / 60), now % 60].map((n) => String(n).padStart(2, '0')).join(':');
  all(s, '.clock span').forEach((d, i) => {
    if (d.textContent !== time[i]) d.textContent = time[i];
  });
  s.dataset.now = String(Math.round(p));
}

/** Follows the page's scroll until the returned function is called. */
export function follow(root: HTMLElement) {
  const box = scrollerOf(root);
  const still = calm();
  const counted = new Set<Element>();

  // The start page's clock and sky: `to` is where the scroll is (0 to 3, a line each), `at` what they show. They run after
  // it on a spring that never overshoots, so a wheel's steps are not seen.
  const evening = { to: 0, at: -1, speed: 0, last: 0, frame: 0 };
  const drift = (s: HTMLElement, beats: HTMLElement[]) => {
    const now = performance.now();
    const dt = Math.min(0.032, (now - evening.last) / 1000);
    evening.last = now;
    evening.speed += (PULL * PULL * (evening.to - evening.at) - 2 * PULL * evening.speed) * dt;
    evening.at += evening.speed * dt;
    const there = Math.abs(evening.to - evening.at) < 0.0005 && Math.abs(evening.speed) < 0.001;
    if (there) [evening.at, evening.speed] = [evening.to, 0];
    paint(s, beats, clamp(evening.at, 0, beats.length - 1));
    evening.frame = there ? 0 : requestAnimationFrame(() => drift(s, beats));
  };

  const tick = () => {
    const P = box.getBoundingClientRect();
    const H = P.height;
    const narrow = P.width <= siteStory.narrow;
    const near = (r: DOMRect) => r.bottom > P.top - 50 && r.top < P.bottom + 50;
    /** How far a tall section has gone through the window while its inside was pinned. */
    const through = (r: DOMRect) => clamp((P.top - r.top) / (r.height - H));
    /** From entering the window at the bottom to leaving it at the top. */
    const across = (r: DOMRect) => clamp((P.bottom - r.top) / (r.height + H));

    for (const s of all(root, '.sheet')) {
      const r = s.getBoundingClientRect();
      if (near(r)) s.style.setProperty('--e', String(still ? 0 : clamp((r.top - P.top - H * 0.12) / (H * 0.88))));
    }

    for (const s of all(root, '.say')) {
      const r = s.getBoundingClientRect();
      if (!near(r)) continue;
      const lines = all(s, '.ln');
      const p = through(r) * lines.length;
      const now = Math.min(lines.length - 1, Math.floor(p));
      s.dataset.now = String(now);
      s.style.setProperty('--s', String(across(r)));
      lines.forEach((l, i) => {
        l.classList.toggle('on', i === now);
        l.classList.toggle('past', i < now);
        const words = all(l, '.word1');
        words.forEach((w, k) => w.classList.toggle('lit', still || p - i > 0.12 + (k / words.length) * 0.5));
      });
      // The brands' line: the ads are swept away, the ground comes up, then the verb happens to it.
      s.style.setProperty('--f', String(still ? Number(p >= 1) : clamp((p - 0.84) / 0.26)));
      s.style.setProperty('--lvl', String(still ? 0 : clamp((p - 1.32) / 0.6)));
      all(s, '.bite').forEach((b, i) => b.classList.toggle('on', p > 1.2 + i * 0.24));
      // The organizers' line: who says what, and where everyone stands.
      all(s, '.bub').forEach((b) => b.classList.toggle('on', Number(b.dataset.at) === now && (still || p - now > 0.22)));
      for (const m of all(s, '.mate')) {
        const [x, y, size = '1'] = (narrow ? m.dataset.narrow! : m.dataset.wide!).split('|')[now].split(',');
        m.style.setProperty('--x', `${x}px`);
        m.style.setProperty('--y', `${y}px`);
        m.style.setProperty('--z', size);
      }
    }

    // The start page's evening: where the scroll is between two lines is what time it is.
    for (const s of all(root, '.eve')) {
      if (!near(s.getBoundingClientRect())) continue;
      const beats = all(s, '[data-at]');
      const rects = beats.map((b) => b.getBoundingClientRect());
      const mid = P.top + H * (narrow ? 0.58 : 0.5);
      const p = clamp((mid - rects[0].top) / rects[0].height - 0.5, 0, beats.length - 1);
      evening.to = p;
      if (still || evening.at < 0) {
        evening.at = p;
        paint(s, beats, p);
      } else if (!evening.frame) {
        evening.last = performance.now();
        evening.frame = requestAnimationFrame(() => drift(s, beats));
      }
      beats.forEach((b, i) => {
        const off = i - p;
        b.classList.toggle('on', still || Math.abs(off) < 0.36);
        // On a phone a line that is done passes behind the clock: it is gone by then.
        const done = narrow && off < 0;
        b.style.opacity = String(still ? 1 : clamp(1.25 - Math.abs(off) * (done ? 3.2 : 2), done ? 0 : 0.14));
      });
    }

    for (const s of all(root, '.cmp')) {
      const r = s.getBoundingClientRect();
      if (!near(r)) continue;
      s.style.setProperty('--s', String(across(r)));
      for (const c of all(s, '.col')) if (still || c.getBoundingClientRect().top < P.top + H * 0.82) c.classList.add('in');
    }

    for (const f of all(root, '.film')) {
      const r = f.getBoundingClientRect();
      if (!near(r)) continue;
      const secs = all(f, '.sec');
      const tops = secs.map((s) => s.getBoundingClientRect());
      const pic = f.querySelector('.pic')!.getBoundingClientRect();
      // Where each colour's edge crosses the picture, in % of its height: the slide changes on that very line.
      const edge = tops.map((t) => ((t.top - pic.top) / pic.height) * 100);
      const last = secs.length - 1;
      all(f, '.lay').forEach((l, i) => {
        const from = i ? clamp(edge[i], -12, 112) : -12;
        const to = i < last ? clamp(100 - edge[i + 1], -12, 112) : -12;
        l.style.clipPath = `inset(${from}% -30% ${to}% -30%)`;
        const on = still || ((i ? edge[i] < 45 : r.top < P.top + H * 0.5) && (i === last || edge[i + 1] > 30));
        l.classList.toggle('on', on);
        const q = clamp((P.top + H * 0.5 - tops[i].top) / tops[i].height);
        l.style.setProperty('--l', String(q));
        l.style.setProperty('--o', String(still ? 1 : clamp((q - 0.2) / 0.4)));
        const n = l.querySelector<HTMLElement>('[data-count]');
        if (on && n && !counted.has(n)) {
          counted.add(n);
          if (!still) count(n);
        }
      });
      const rail = f.querySelector<HTMLElement>('.rail')!;
      const rr = rail.getBoundingClientRect();
      rail.style.setProperty('--p', String(through(r)));
      rail.style.color = secs[Math.max(0, tops.findLastIndex((t) => t.top < rr.top + rr.height / 2))].dataset.ink ?? '';
      // On a phone the text passes the picture: it is only there while it is above it.
      for (const s of secs) {
        const t = s.firstElementChild as HTMLElement;
        t.style.opacity = narrow ? String(clamp(1.25 - (t.getBoundingClientRect().top - P.top) / (H * 0.14))) : '';
      }
    }

    for (const c of all(root, '.cue')) if (still || c.getBoundingClientRect().top < P.top + H * 0.6) c.classList.add('seen');

    const stacks = all(root, '.stack');
    stacks.forEach((s, i) => {
      if (s.getBoundingClientRect().top < P.top + H * 0.45) s.classList.add('seen');
      const next = stacks[i + 1];
      if (!next || still) return;
      const c = clamp(1 - (next.getBoundingClientRect().top - P.top) / H);
      s.style.transform = c ? `scale(${1 - c * 0.06})` : '';
      s.style.filter = c ? `brightness(${1 - c * 0.25})` : '';
    });

    for (const e of all(root, '.end')) {
      const top = e.getBoundingClientRect().top - P.top;
      e.style.setProperty('--g', String(still ? 0 : clamp((top - H * 0.02) / (H * 0.6))));
      e.classList.toggle('seen', top < H * 0.45);
    }
  };

  let frame = 0;
  const queue = () => {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        tick();
      });
  };
  tick();
  box.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  return () => {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(evening.frame);
    box.removeEventListener('scroll', queue);
    window.removeEventListener('resize', queue);
  };
}

/** Counts a number up to itself, once. */
function count(el: HTMLElement) {
  const to = Number(el.dataset.count);
  const start = performance.now();
  const step = (now: number) => {
    const p = clamp((now - start) / 1300);
    el.textContent = String(Math.round(to * (1 - (1 - p) ** 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  step(start);
}
