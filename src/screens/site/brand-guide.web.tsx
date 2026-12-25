// The brand rules on /press (docs/tech/SITE.md "Press"; mock-up docs/design/mockups/brand-guide-2.html): the logos to
// download, the room around them, colours and type, the name, then every example in one place, and who may use what.
// The check and the cross stand only at the examples and at what is allowed, and always look the same.
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { Icon } from '@/components/icon';
import { brandSurface, categoryColors, siteStory } from '@/constants/theme';
import { t } from '@/i18n';

import { CONTACT } from './shell';
import { vars } from './story/art';
import { uri } from './story/kit.web';

const k = (key: string, v?: object) => t(`site.press.guide.${key}`, v);
const kit = (file: string) => `/press-kit/${file}`;
const [WORD, DARK, WHITE] = ['mitda-wordmark.svg', 'mitda-wordmark-dark.svg', 'mitda-wordmark-white.svg'].map(kit);
/** Drawn by scripts/brand-assets.mjs. The two photos are cut from site-chemnitz.jpg. */
const HAND = uri(require('@/assets/images/brand/guide/hand.svg'));
const NO_HAND = uri(require('@/assets/images/brand/guide/no-hand.svg'));
const RECOLOURED = uri(require('@/assets/images/brand/guide/recoloured.svg'));
const photo = (file: number): CSSProperties => ({ background: `url(${uri(file)}) 50%/cover` });

/** The files scripts/brand-assets.mjs writes to public/press-kit. */
const LOGOS = [
  { key: 'wordmark', file: 'mitda-wordmark', ground: brandSurface.flamingo },
  { key: 'dark', file: 'mitda-wordmark-dark', ground: brandSurface.ink },
  { key: 'symbol', file: 'mitda-symbol', ground: categoryColors.violet.soft },
  { key: 'icon', file: 'mitda-icon', ground: categoryColors.blue.soft },
  { key: 'black', file: 'mitda-wordmark-black', ground: brandSurface.onBlue },
  { key: 'white', file: 'mitda-wordmark-white', ground: siteStory.kinds[0].strong },
] as const;
/** `share`: how much of a design it may take. Blue and plum never touch (BRAND.md "Colour" rule 2). */
const COLOURS = [
  { key: 'flamingo', share: 5, hex: brandSurface.flamingo, on: brandSurface.ink },
  { key: 'blue', share: 1.35, hex: brandSurface.blue, on: brandSurface.onBlue },
  { key: 'ink', share: 3, hex: brandSurface.ink, on: brandSurface.flamingo },
  { key: 'plum', share: 1.5, hex: brandSurface.plum, on: brandSurface.onBlue },
] as const;
const FONTS = [
  { key: 'display', href: 'https://fonts.google.com/specimen/Unbounded' },
  { key: 'body', href: 'https://fonts.google.com/specimen/DM+Sans' },
] as const;

const Poster = ({ tight }: { tight?: boolean }) => (
  <span className={tight ? 'flyer tight' : 'flyer'}>
    <img src={WORD} alt="" />
    <em>{k('pairs.room.poster')}</em>
  </span>
);
/** Right, then wrong; the captions are in site.press.guide.pairs. `on` / `onWrong`: the tile's own ground. */
const PAIRS: { key: string; right: () => ReactNode; wrong: () => ReactNode; on?: CSSProperties; onWrong?: CSSProperties }[] = [
  { key: 'shape', right: () => <img src={WORD} alt="" />, wrong: () => <img src={WORD} alt="" className="squashed" /> },
  { key: 'colour', right: () => <img src={WORD} alt="" />, wrong: () => <img src={RECOLOURED} alt="" />, on: { background: brandSurface.flamingo } },
  { key: 'hand', right: () => <img src={DARK} alt="" />, wrong: () => <img src={NO_HAND} alt="" />, on: { background: brandSurface.ink } },
  {
    key: 'photo',
    right: () => <img src={WHITE} alt="" />,
    wrong: () => <img src={WORD} alt="" />,
    on: photo(require('@/assets/images/brand/guide/sky.jpg')),
    onWrong: photo(require('@/assets/images/brand/guide/city.jpg')),
  },
  { key: 'room', right: () => <Poster />, wrong: () => <Poster tight /> },
  ...['small', 'genitive', 'word'].map((key) => ({ key, right: () => <q>{k(`pairs.${key}.good`)}</q>, wrong: () => <q>{k(`pairs.${key}.bad`)}</q> })),
];

/** The one sign for right and wrong. */
function Mark({ ok }: { ok: boolean }) {
  return (
    <i className={ok ? 'verdict yes' : 'verdict no'} role="img" aria-label={k(ok ? 'right' : 'wrong')}>
      <Icon name={ok ? 'check' : 'close'} size="body" color={brandSurface.onBlue} />
    </i>
  );
}

function Example({ ok, name, ground, children }: { ok: boolean; name: string; ground?: CSSProperties; children: ReactNode }) {
  return (
    <figure>
      <div style={ground}>{children}</div>
      <figcaption>
        <Mark ok={ok} />
        <span>{k(`pairs.${name}.${ok ? 'right' : 'wrong'}`)}</span>
      </figcaption>
    </figure>
  );
}

/** The four colours, as wide as they may be used; a press copies the value and says so in its place. */
function Colours() {
  const [copied, setCopied] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copy = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
    } catch {
      return; // refused by the browser: the value stands there to be typed
    }
    setCopied(hex);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(undefined), 2000);
  };
  return (
    <div className="stripes">
      {COLOURS.map((c) => (
        <button key={c.key} type="button" aria-label={k('colours.copy', { name: k(`colours.${c.key}.name`), hex: c.hex })} style={{ background: c.hex, color: c.on, ...vars({ '--f': c.share }) }} onClick={() => copy(c.hex)}>
          <b>{k(`colours.${c.key}.name`)}</b>
          <span>{k(`colours.${c.key}.job`)}</span>
          <span className="hex">{copied === c.hex ? k('colours.copied') : c.hex}</span>
        </button>
      ))}
      <span className="sr" role="status">
        {copied ? k('colours.copied') : ''}
      </span>
    </div>
  );
}

export function BrandGuide() {
  return (
    <>
      <section className="guide kit-logos sheet canvas">
        <h2>{k('logos.title')}</h2>
        <p className="p">{k('logos.lead')}</p>
        <ul className="logos">
          {LOGOS.map((l) => (
            <li key={l.key}>
              <div className={l.key} style={{ background: l.ground }}>
                <img src={kit(`${l.file}.svg`)} alt="" />
              </div>
              <p>
                <b>{k(`logos.${l.key}.name`)}</b>
                <small>{k(`logos.${l.key}.use`)}</small>
              </p>
              <span>
                {(['svg', 'png'] as const).map((type) => (
                  <a key={type} href={kit(`${l.file}.${type}`)} download aria-label={k('logos.get', { name: `${k(`logos.${l.key}.name`)} ${k(`logos.${l.key}.use`)}`, type: type.toUpperCase() })}>
                    {type.toUpperCase()}
                  </a>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="guide air sheet">
        <h2>{k('air.title')}</h2>
        <p className="p">{k('air.lead')}</p>
        <div className="two">
          <div className="zone" aria-hidden="true">
            <img src={DARK} alt="" />
            {['t', 'b', 'l', 'r'].map((side) => (
              <i key={side} className={side}>
                <img src={HAND} alt="" />
              </i>
            ))}
          </div>
          <div className="least">
            <p>
              <b>{k('air.least')}</b> {k('air.real')}
            </p>
            {[
              { key: 'wordmark', src: DARK, width: 72 },
              { key: 'hand', src: HAND, width: 20 },
            ].map((x) => (
              <div key={x.key}>
                <img src={x.src} width={x.width} alt={k(`air.${x.key}.name`)} />
                <span>
                  {k(`air.${x.key}.screen`)}
                  <small>{k(`air.${x.key}.print`)}</small>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="guide look sheet canvas">
        <h2>{k('colours.title')}</h2>
        <p className="p">{k('colours.lead')}</p>
        <Colours />
        <div className="fonts">
          {FONTS.map((f) => (
            <div key={f.key} className={f.key}>
              <p aria-hidden="true">{k(`fonts.${f.key}.sample`)}</p>
              <p>
                <b>{k(`fonts.${f.key}.name`)}</b> {k(`fonts.${f.key}.use`)}{' '}
                <a href={f.href} target="_blank" rel="noopener" aria-label={k('fonts.get', { name: k(`fonts.${f.key}.name`) })}>
                  {k('fonts.link')}
                </a>
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="guide sheet" style={{ background: categoryColors.yellow.soft }}>
        <h2>{k('name.title')}</h2>
        <p className="p">{k('name.lead')}</p>
      </section>

      <section className="guide sheet" style={{ background: categoryColors.violet.soft }}>
        <h2>{k('pairs.title')}</h2>
        <p className="p">{k('pairs.lead')}</p>
        <div className="pairs">
          {PAIRS.map((x) => (
            <div key={x.key}>
              <Example ok name={x.key} ground={x.on}>
                {x.right()}
              </Example>
              <Example ok={false} name={x.key} ground={x.onWrong}>
                {x.wrong()}
              </Example>
            </div>
          ))}
        </div>
        <small className="credit">{t('site.city.credit')}</small>
      </section>

      <section className="guide may sheet" style={{ background: brandSurface.flamingo }}>
        <h2 className="lines">{k('may.title')}</h2>
        <p className="p">{k('may.lead')}</p>
        <div className="two">
          {(['free', 'ask'] as const).map((x) => (
            <div key={x}>
              <h3>{k(`may.${x}.title`)}</h3>
              <ul>
                {(x === 'free' ? ['press', 'places', 'line'] : ['ads', 'sale', 'partner']).map((y) => (
                  <li key={y}>
                    <Mark ok={x === 'free'} />
                    <span>{k(`may.${x}.${y}`)}</span>
                  </li>
                ))}
              </ul>
              {x === 'ask' ? (
                <a className="btn" href={`mailto:${CONTACT}`}>
                  {CONTACT}
                </a>
              ) : null}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
