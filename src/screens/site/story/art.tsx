// The partner pages' drawings (docs/tech/SITE.md "The partner pages"), plain SVG: what a brand gives away with its
// initial on it, the hall of an organizer's event, and the three round things on /partners seen from above. Web only.
import type { CSSProperties, ReactNode } from 'react';

import { brandSurface as b, categoryColors as c, siteStory } from '@/constants/theme';

const { art, kinds } = siteStory;
export const vars = (v: Record<`--${string}`, string | number>) => v as CSSProperties;

/** Stands in for a brand's logo until it has a name: a star, `size` high round its middle. */
export const Star = ({ x, y, size, fill }: { x: number; y: number; size: number; fill: string }) => (
  <path transform={`translate(${x} ${y}) scale(${size / 20})`} d="M0-10l2.9 6 6.6.9-4.8 4.6 1.2 6.5L0 4.9-5.9 8l1.2-6.5L-9.5-3.1l6.6-.9z" fill={fill} stroke={fill} strokeWidth="1.6" strokeLinejoin="round" />
);

/** What a brand gives away: 0 a bottle, 1 a box of fries, 2 a bag. `mark`: the letter on it, without one a star. */
export function Product({ kind, mark }: { kind: number; mark?: string }) {
  const letter = (x: number, y: number, size: number, fill: string) =>
    mark === undefined ? (
      <Star x={x} y={y - size * 0.36} size={size * 0.82} fill={fill} />
    ) : (
    <text x={x} y={y} textAnchor="middle" fontFamily="var(--disp)" fontSize={size} fill={fill}>
        {mark}
      </text>
    );
  const strong = kinds[kind].strong;
  return (
    <svg viewBox="0 0 80 110" aria-hidden="true">
      {kind === 0 ? (
        <>
          <path d="M31 5h18v20c0 9 13 13 13 29v44c0 6-4 10-10 10H28c-6 0-10-4-10-10V54c0-16 13-20 13-29z" fill={art.glass} />
          <path d="M52 27c4 7 10 12 10 27v44c0 6-4 10-10 10h-6c6 0 8-4 8-10V54c0-14-5-19-5-29z" fill={strong} opacity=".55" />
          <rect x="29" y="1" width="22" height="10" rx="4" fill={art.cap} />
          <rect x="18" y="56" width="44" height="34" fill={b.onBlue} />
          {letter(40, 83, 26, strong)}
          <path d="M24 50c1-7 6-11 9-16" stroke={b.onBlue} strokeWidth="4" strokeLinecap="round" opacity=".55" fill="none" />
        </>
      ) : kind === 1 ? (
        <>
          {[
            [18, 22, -8],
            [26, 9, -4],
            [36, 17, 3],
            [45, 5, -2],
            [54, 15, 5],
            [61, 24, 8],
          ].map(([x, y, r]) => (
            <g key={x} transform={`rotate(${r} ${x} 80)`}>
              <rect x={x - 5} y={y} width="11" height={64 - y} rx="3" fill={art.fry} />
              <rect x={x + 2} y={y + 2} width="4" height={60 - y} rx="2" fill={art.fryEdge} />
            </g>
          ))}
          <path d="M6 46q34 16 68 0l-8 56c-1 4-3 6-7 6H21c-4 0-6-2-7-6z" fill={art.box} />
          <path d="M74 46l-8 56c-1 4-3 6-7 6h-8c4 0 6-2 7-6l6-52q5-1 10-4z" fill={strong} opacity=".6" />
          <circle cx="40" cy="80" r="17" fill={b.onBlue} />
          {letter(40, 89, 23, strong)}
        </>
      ) : (
        <>
          <path d="M25 46V28a15 17 0 0 1 30 0v18" fill="none" stroke={strong} strokeWidth="6" strokeLinecap="round" />
          <path d="M8 40h64l4 60c0 5-3 8-8 8H12c-5 0-8-3-8-8z" fill={siteStory.paper} />
          <path d="M60 40h12l4 60c0 5-3 8-8 8H56c5 0 8-3 8-8z" fill={c.violet.soft} />
          {letter(39, 90, 38, strong)}
        </>
      )}
    </svg>
  );
}

const SEATS = (() => {
  const [w, h] = [1180, 330];
  const out: [number, number][] = [];
  for (const r of [182, 228, 274, 316]) {
    const n = Math.floor((Math.PI * r) / 37);
    for (let i = 0; i <= n; i++) {
      const a = (Math.PI * i) / n;
      out.push([Math.round(w / 2 - Math.cos(a) * r * 1.72), Math.round(h + 4 - Math.sin(a) * r)]);
    }
  }
  const far = ([x, y]: [number, number], [u, v]: [number, number]) => Math.hypot(x - u, y - v);
  // The one who finds it sits here; the word travels outwards from that seat (`--w` ms).
  const first = out.reduce((m, p) => (far(p, [690, 160]) < far(m, [690, 160]) ? p : m));
  return out.map((p) => ({ x: p[0], y: p[1], at: p === first ? 700 : Math.round(1300 + far(p, first) * 1.7) }));
})();

/** Rows of seats round a stage: the event stands in the dome under them. `ink`: on the ink ground of the page's end. */
export function Hall({ ink, when, title, wave }: { ink?: boolean; when: string; title: string; /** Changes when the word goes round again. */ wave?: boolean }) {
  return (
    <div className={`hall${ink ? ' inkhall' : ''}`} data-wave={wave ? 1 : 0} aria-hidden="true">
      <svg width="1180" height="330" viewBox="0 0 1180 330" style={{ overflow: 'visible' }}>
        {SEATS.map((s) => (
          <circle key={`${s.x}.${s.y}`} className="seatc" cx={s.x} cy={s.y} r="15" style={vars({ '--w': s.at })} />
        ))}
        <ellipse cx="590" cy="334" rx="268" ry="146" fill={ink ? b.flamingo : b.ink} />
        {ink ? null : <rect x="322" y="333" width="536" height="60" fill={b.ink} />}
      </svg>
      <div className="dome">
        <small>{when}</small>
        <div className={`U${title.length > 15 ? ' long' : ''}`}>{title}</div>
      </div>
    </div>
  );
}

const ring = (n: number, r: number, draw: (x: number, y: number, i: number) => ReactNode) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    // Rounded, so the server's markup and the browser's are the same text.
    return draw(Math.round((200 + Math.cos(a) * r) * 10) / 10, Math.round((200 + Math.sin(a) * r) * 10) / 10, i);
  });
const dots = (n: number, r: number, size: number, fill: string) => ring(n, r, (x, y, i) => <circle key={`${r}.${i}`} className="it" style={vars({ '--i': i })} cx={x} cy={y} r={size} fill={fill} />);
const middle = (r: number, fill: string, text: string, on: string, small?: boolean) => (
  <>
    <circle cx="200" cy="200" r={r} fill={fill} />
    <text x="200" y={small ? 210 : 212} textAnchor="middle" fill={on} className={small ? 'small' : undefined}>
      {text}
    </text>
  </>
);

/** A table with its chairs, a hall round its stage, a tray with one of each: all round, seen from above. `bare`: without its ground. */
export function Disc({ of, label, bare }: { of: 'place' | 'event' | 'brand'; label: string; bare?: boolean }) {
  const strong = kinds[0].strong;
  return (
    <svg data-disc={of} viewBox="0 0 400 400" aria-hidden="true">
      {of === 'place' ? (
        <>
          <circle cx="200" cy="200" r="200" fill={b.ink} />
          {dots(9, 146, 33, b.flamingo)}
          {middle(94, siteStory.dusk, label, b.onBlue)}
        </>
      ) : of === 'event' ? (
        <>
          {bare ? null : <circle cx="200" cy="200" r="200" fill={b.flamingo} />}
          {dots(14, 104, 12, b.plum)}
          {dots(20, 138, 12, b.plum)}
          {dots(26, 172, 12, b.plum)}
          {middle(76, b.ink, label, b.flamingo)}
        </>
      ) : (
        <>
          <circle cx="200" cy="200" r="200" fill={bare ? b.onBlue : strong} opacity={bare ? 0.12 : 1} />
          {ring(6, 134, (x, y, i) => (
            <g key={i} className="it" style={vars({ '--i': i, '--g': '110ms' })}>
              {i % 3 === 0 ? (
                <>
                  <circle cx={x} cy={y} r="42" fill={b.onBlue} />
                  <circle cx={x} cy={y} r="34" fill={art.fry} />
                  <circle cx={x - 10} cy={y - 9} r="9" fill={c.yellow.soft} />
                  <circle cx={x + 11} cy={y + 8} r="6" fill={c.yellow.soft} />
                </>
              ) : i % 3 === 1 ? (
                <>
                  <circle cx={x} cy={y} r="29" fill="none" stroke={art.dough} strokeWidth="27" />
                  <circle cx={x} cy={y} r="29" fill="none" stroke={b.flamingo} strokeWidth="18" />
                  {ring(7, 29, (a, d, j) => (
                    <circle key={j} cx={a - 200 + x} cy={d - 200 + y} r="3" fill={[b.plum, b.blue, art.box][j % 3]} />
                  ))}
                </>
              ) : (
                <>
                  <circle cx={x} cy={y} r="42" fill={kinds[2].strong} />
                  <circle cx={x} cy={y} r="33" fill="none" stroke={c.violet.soft} strokeWidth="3" />
                  <circle cx={x - 10} cy={y - 6} r="4.5" fill={b.onBlue} />
                  <circle cx={x + 10} cy={y - 6} r="4.5" fill={b.onBlue} />
                  <path d={`M${x - 12} ${y + 8}q12 12 24 0`} stroke={b.onBlue} strokeWidth="5" strokeLinecap="round" fill="none" />
                </>
              )}
            </g>
          ))}
          {middle(66, b.onBlue, label, strong, !bare)}
        </>
      )}
    </svg>
  );
}

/** A table from above with four free seats: /for-places' empty evening. */
export const TableTop = () => (
  <svg viewBox="0 0 240 240" aria-hidden="true">
    <circle cx="120" cy="120" r="62" fill={b.ink} />
    {[
      [120, 22],
      [218, 120],
      [120, 218],
      [22, 120],
    ].map(([x, y]) => (
      <circle key={`${x}.${y}`} cx={x} cy={y} r="19" fill="none" stroke={b.ink} strokeWidth="5" />
    ))}
  </svg>
);

const bitten = (seed: number, dx: number, dy: number, fill: string) => (
  <g transform={`translate(${dx} ${dy})`} fill={fill}>
    <circle cx="100" cy="100" r="90.5" />
    {Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2 + seed;
      return <circle key={i} cx={(100 + Math.cos(a) * 80).toFixed(1)} cy={(100 + Math.sin(a) * 80).toFixed(1)} r={19 + (i % 3) * 1.4} />;
    })}
  </g>
);
/** A bite out of the ground, from the top right corner or the left edge: shallow teeth, a crust, crumbs beside it and some that fall. */
export function Bite({ from }: { from: 'top' | 'left' }) {
  const top = from === 'top';
  return (
    <div className={`bite ${from}`}>
      <svg viewBox="0 0 200 200">
        {bitten(top ? 0.2 : 0.1, top ? -5 : 5, top ? 5 : -4, 'color-mix(in srgb,var(--k) 45%,var(--ks))')}
        {bitten(top ? 0.2 : 0.1, 0, 0, siteStory.paper)}
        <g fill="color-mix(in srgb,var(--k) 55%,var(--ks))">
          {[
            [0.55, 113, 4.2],
            [0.8, 121, 2.4],
            [1.02, 112, 3],
            [1.3, 119, 3.6],
            [0.3, 120, 2.6],
          ].map(([a, q, z]) => {
            const t = top ? Math.PI - a : a - 0.8;
            const [x, y] = [(100 + Math.cos(t) * q).toFixed(1), (100 + Math.sin(t) * q).toFixed(1)];
            return <rect key={a} x={x} y={y} width={z * 2} height={z * 1.7} rx={z * 0.7} transform={`rotate(${Math.round(a * 70)} ${x} ${y})`} />;
          })}
        </g>
      </svg>
      {[
        [18, 70, -30],
        [30, 86, -60],
        [24, 60, 10],
        [52, 92, 20],
        [12, 50, -80],
        [64, 88, 50],
      ].map(([x, y, c], i) => (
        <i key={x} className="crumb" style={{ left: `${x}%`, top: `${y}%`, width: 10 + (i % 3) * 5, height: 9 + (i % 2) * 5, ...vars({ '--cx': `${c}px`, '--i': i }) }} />
      ))}
    </div>
  );
}
