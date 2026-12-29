// What the scroll does on the partner pages (docs/tech/SITE.md "The partner pages"). One listener on the page's scroller
// writes variables and classes onto the markup, never React state, so a scroll renders nothing. Everything is a ratio of
// two rects: the picture moves exactly as far as the hand does. Web only.
import { siteStory } from '@/constants/theme';

import { calm } from '../motion';

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const all = (root: Element, s: string) => [...root.querySelectorAll<HTMLElement>(s)];

/** The page's own scroller (SitePage's ScrollView), not the window. */
export function scrollerOf(el: HTMLElement) {
  let p: HTMLElement | null = el.parentElement;
  while (p && !/auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement;
  return p ?? document.documentElement;
}

/** Follows the page's scroll until the returned function is called. */
export function follow(root: HTMLElement) {
  const box = scrollerOf(root);
  const still = calm();
  const counted = new Set<Element>();

  const tick = () => {
    const P = box.getBoundingClientRect();
    const H = P.height;
    const narrow = P.width <= siteStory.narrow;
    const near = (r: DOMRect) => r.bottom > P.top - 50 && r.top < P.bottom + 50;
    /** How far a tall section has gone through the window while its inside was pinned. */
    const through = (r: DOMRect) => clamp((P.top - r.top) / (r.height - H));
    /** From entering the window at the bottom to leaving it at the top. */
    const across = (r: DOMRect) => clamp((P.bottom - r.top) / (r.height + H));

    // Every rect is read before the first write: a read after a write would lay the page out again, once for each section.
    const writes: (() => void)[] = [];

    for (const s of all(root, '.sheet')) {
      const r = s.getBoundingClientRect();
      if (near(r)) writes.push(() => s.style.setProperty('--e', String(still ? 0 : clamp((r.top - P.top - H * 0.12) / (H * 0.88)))));
    }

    for (const s of all(root, '.say')) {
      const r = s.getBoundingClientRect();
      if (!near(r)) continue;
      writes.push(() => {
        const lines = all(s, '.ln');
        const p = through(r) * lines.length;
        const now = Math.min(lines.length - 1, Math.floor(p));
        if (s.dataset.now !== String(now)) s.dataset.now = String(now);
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
      });
    }

    for (const s of all(root, '.cmp')) {
      const r = s.getBoundingClientRect();
      if (!near(r)) continue;
      const come = all(s, '.col:not(.in)').filter((c) => still || c.getBoundingClientRect().top < P.top + H * 0.82);
      writes.push(() => {
        s.style.setProperty('--s', String(across(r)));
        come.forEach((c) => c.classList.add('in'));
      });
    }

    for (const f of all(root, '.film')) {
      const r = f.getBoundingClientRect();
      if (!near(r)) continue;
      const secs = all(f, '.sec');
      const tops = secs.map((s) => s.getBoundingClientRect());
      const pic = f.querySelector('.pic')!.getBoundingClientRect();
      const rail = f.querySelector<HTMLElement>('.rail')!;
      const rr = rail.getBoundingClientRect();
      const texts = secs.map((s) => s.firstElementChild as HTMLElement);
      const above = narrow ? texts.map((t) => t.getBoundingClientRect().top - P.top) : [];
      // Where each colour's edge crosses the picture, in % of its height: the slide changes on that very line.
      const edge = tops.map((t) => ((t.top - pic.top) / pic.height) * 100);
      const last = secs.length - 1;
      writes.push(() => {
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
        rail.style.setProperty('--p', String(through(r)));
        rail.style.color = secs[Math.max(0, tops.findLastIndex((t) => t.top < rr.top + rr.height / 2))].dataset.ink ?? '';
        // On a phone the text passes the picture: it is only there while it is above it.
        texts.forEach((t, i) => (t.style.opacity = narrow ? String(clamp(1.25 - above[i] / (H * 0.14))) : ''));
      });
    }

    for (const c of all(root, '.cue:not(.seen)')) if (still || c.getBoundingClientRect().top < P.top + H * 0.6) writes.push(() => c.classList.add('seen'));

    const stacks = all(root, '.stack');
    const heights = stacks.map((s) => s.getBoundingClientRect().top - P.top);
    stacks.forEach((s, i) => {
      if (heights[i] < H * 0.45) writes.push(() => s.classList.add('seen'));
      if (i === stacks.length - 1 || still) return;
      const c = clamp(1 - heights[i + 1] / H);
      writes.push(() => {
        s.style.transform = c ? `scale(${1 - c * 0.06})` : '';
        s.style.filter = c ? `brightness(${1 - c * 0.25})` : '';
      });
    });

    for (const e of all(root, '.end')) {
      const top = e.getBoundingClientRect().top - P.top;
      writes.push(() => {
        e.style.setProperty('--g', String(still ? 0 : clamp((top - H * 0.02) / (H * 0.6))));
        e.classList.toggle('seen', top < H * 0.45);
      });
    }

    for (const write of writes) write();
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
