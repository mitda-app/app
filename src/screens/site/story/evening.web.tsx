import { brandSurface, siteStory } from '@/constants/theme';
import { t } from '@/i18n';

import { vars } from './art';
import { Marked } from './kit.web';

/** What the clock says at each line. The last one is the first again: with mitda the evening starts over. */
const LINES = [
  { key: 'idea', at: '18:12' },
  { key: 'shrug', at: '19:40' },
  { key: 'sofa', at: '22:15' },
  { key: 'out', at: '18:12' },
] as const;

const TICKS = Array.from({ length: 12 }, (_, i) => i * 30);
// Left and top in %, size in px: thinner towards the horizon.
const STARS = Array.from({ length: 34 }, (_, i) => [(i * 61.8 + 7) % 100, ((i * 37) % 71) ** 2 / 68, 2 + ((i * 5) % 3)]);

const CRATERS = [
  [122, 82, 9],
  [84, 116, 13],
  [124, 126, 7],
] as const;

/** A disc drawn like the magnifying glass on /about: a thick ink rim and one stroke of light. */
const Rim = ({ r, fill, shine }: { r: number; fill: string; shine: string }) => (
  <>
    <circle cx="100" cy="100" r={r} fill={fill} stroke={brandSurface.ink} strokeWidth="13" />
    <path d={`M${100 - r * 0.53} ${100 - r * 0.31}a${r * 0.61} ${r * 0.61} 0 0 1 ${r * 0.36} ${-r * 0.28}`} fill="none" stroke={shine} strokeWidth="9" strokeLinecap="round" />
  </>
);

/**
 * The evening everyone knows, told by its clock (owner, 2026-12-22: no drawings, but it follows the scroll). The lines
 * scroll past a clock that stands: scrolling is what lets the evening pass. The hands follow it on a soft spring, never
 * tied to the wheel (owner), and behind them the sun goes down and the moon comes up; at the last line all of it runs back to where it began. scroll.ts writes the time
 * (`--t`: 0 at the first line, 1 at the third; `--h` / `--m`: the hands; `--d`: the last line's ground) and the line that is on.
 */
export const Evening = () => (
  <section className="eve sheet" data-now={0} style={vars({ '--h': '546deg', '--m': '72deg' })}>
    <div className="sky" aria-hidden="true">
      <div>
        <i className="dusk" />
        <i className="glow" />
        <i className="night" />
        <i className="again" />
        <div className="stars">
          {STARS.map(([left, top, size], i) => (
            <i key={i} style={{ left: `${left.toFixed(1)}%`, top: `${top.toFixed(1)}%`, width: size, height: size, ...vars({ '--i': i % 7 }) }} />
          ))}
        </div>
        <svg className="sun" viewBox="0 0 200 200">
          <g className="rays" stroke={siteStory.art.cap} strokeWidth="13" strokeLinecap="round">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <path key={i} d="M100 6v12" transform={`rotate(${i * 45} 100 100)`} />
            ))}
          </g>
          <Rim r={58} fill={siteStory.art.cap} shine={brandSurface.onBlue} />
        </svg>
        <svg className="moon" viewBox="0 0 200 200">
          <Rim r={64} fill={brandSurface.onRecap} shine={brandSurface.onBlue} />
          {CRATERS.map(([x, y, r]) => (
            <circle key={x} cx={x} cy={y} r={r} fill={brandSurface.flamingo} />
          ))}
        </svg>
      </div>
    </div>
    <div className="clock U" aria-hidden="true">
      <div>
        <svg viewBox="0 0 200 200">
          <path d="M100 0v14" stroke={brandSurface.plum} strokeWidth="25" strokeLinecap="round" />
          <Rim r={84} fill={brandSurface.onBlue} shine={brandSurface.flamingo} />
          {TICKS.map((a) => (
            <path key={a} d={a % 90 ? 'M100 32v2' : 'M100 32v8'} stroke={brandSurface.ink} strokeWidth="7" strokeLinecap="round" transform={`rotate(${a} 100 100)`} />
          ))}
          <path className="hour" d="M100 100V66" stroke={brandSurface.ink} strokeWidth="15" strokeLinecap="round" />
          <path className="minute" d="M100 100V50" stroke={brandSurface.plum} strokeWidth="10" strokeLinecap="round" />
          <circle cx="100" cy="100" r="10" fill={brandSurface.ink} />
        </svg>
        <p>
          {[...LINES[0].at].map((c, i) => (
            <span key={i}>{c}</span>
          ))}
        </p>
      </div>
    </div>
    <h2>
      {LINES.map((l) => (
        <span key={l.key} data-at={l.at}>
          <span>
            <Marked text={t(`site.hello.lines.${l.key}`)} mark={(w) => <mark>{w}</mark>} />
          </span>
        </span>
      ))}
    </h2>
  </section>
);
