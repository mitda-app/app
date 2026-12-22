import { Icon } from '@/components/icon';
import { OnSoft } from '@/components/themed-text';
import { brandSurface, categoryColors, siteStory } from '@/constants/theme';
import { t } from '@/i18n';

import { PHOTO, SOURCE } from './city';
import { CONTACT, SiteLink, SitePage } from './shell';
import { vars } from './story/art';
import { Go, Hero, Line, Story, uri, Words } from './story/kit.web';
import { Ending } from './story/mark.web';

const k = (key: string) => t(`site.about.web.${key}`);
type IconName = Parameters<typeof Icon>[0]['name'];
const SIDES: { side: 'guest' | 'partner'; href: string; icons: IconName[] }[] = [
  { side: 'guest', href: '/hello', icons: ['search', 'vote', 'deal', 'transit'] },
  { side: 'partner', href: '/partners', icons: ['store', 'calendar', 'alcoholFree', 'chart'] },
];
/** Who pays, the ones who do first. */
const EARN = ['brands', 'places', 'org', 'guests'] as const;
const FOUR = ['a', 'b', 'c', 'd'] as const;
const FIRM = [
  { key: 'founded', icon: 'person' },
  { key: 'built', icon: 'settings' },
  { key: 'server', icon: 'shield' },
  { key: 'reply', icon: 'mail' },
] as const;

/** The city's houses from left to right: how wide, how high, in windows. Each window lights up at the second or the last line. */
const HOUSES = [[4, 5], [3, 8], [5, 4], [2, 11], [5, 6], [3, 9], [6, 5], [2, 13], [4, 7], [5, 4], [3, 10], [4, 6], [6, 4], [3, 8]] as const;
const W = 22;
const CITY = (() => {
  let x = 0;
  return HOUSES.map(([wide, high], h) => {
    const at = x;
    x += wide * W + 16;
    const windows = Array.from({ length: wide * high }, (_, i) => ({ x: at + 13 + (i % wide) * W, y: 330 - high * W + 14 + Math.floor(i / wide) * W, early: (i * 7 + h * 5) % 9 === 0, i: (i * 5 + h * 3) % 24 }));
    return { x: at, wide: wide * W + 12, y: 330 - high * W, windows };
  });
})();
const CITY_WIDTH = CITY[CITY.length - 1].x + CITY[CITY.length - 1].wide;

/** A magnifying glass that reads along the title and comes to rest beside it. In the glass the title stands once more, larger. */
const Loupe = ({ text }: { text: string }) => (
  <span className="loupe" aria-hidden="true">
    <span className="lens">
      <span>{text}</span>
    </span>
    <svg viewBox="0 0 200 200">
      <path d="M139 139L184 184" stroke={brandSurface.plum} strokeWidth="25" strokeLinecap="round" />
      <circle cx="84" cy="84" r="72" fill="none" stroke={brandSurface.ink} strokeWidth="13" />
      <path d="M46 62a44 44 0 0 1 26 -20" fill="none" stroke={brandSurface.flamingo} strokeWidth="9" strokeLinecap="round" />
    </svg>
  </span>
);

/**
 * /about on the web (docs/tech/SITE.md): who is behind mitda, for guests and for partners at once. The empty Markt, then
 * the city whose windows light up line by line, what each side gets, the small print in large, the money, the company, and a door
 * for each side at the end. The app's is about.tsx.
 */
export function About() {
  const [small, large] = k('print.title').split('\n');
  return (
    <SitePage curtain foot={{ tone: 'ink' }}>
      <Story>
        <Hero own={brandSurface.ink} nav="ink">
          {/* The square, running out into the page's ink where the text stands: no veil, no blur (owner, 2026-12-22). */}
          <img className="photo" src={uri(PHOTO)} alt={t('site.city.alt')} />
          <h1>
            <Words text={k('title')} />
          </h1>
          <p className="p late" style={vars({ '--d': '.6s' })}>
            {k('lead')}
          </p>
          <a className="credit" href={SOURCE} target="_blank" rel="noreferrer">
            {t('site.city.credit')}
          </a>
        </Hero>

        <section className="say city sheet" style={{ background: brandSurface.ink }}>
          <div className="pin">
            <svg className="houses" viewBox={`0 0 ${CITY_WIDTH} 330`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
              {CITY.map((h) => (
                <g key={h.x}>
                  <rect x={h.x} y={h.y} width={h.wide} height={340} rx="7" fill={siteStory.night} />
                  {h.windows.map((w) => (
                    <rect key={`${w.x}.${w.y}`} className={w.early ? 'early' : undefined} x={w.x} y={w.y} width="9" height="12" rx="2.5" style={vars({ '--i': w.i })} />
                  ))}
                </g>
              ))}
            </svg>
            <Line text={k('lines.dead')} leave="lift" on={brandSurface.ink} room={26} />
            <Line text={k('lines.see')} leave="lift" on={brandSurface.ink} room={26} />
            <Line text={k('lines.light')} on={brandSurface.ink} tint={siteStory.art.cap} room={26} />
          </div>
        </section>

        <section className="sides sheet canvas">
          <h2 className="lines">{k('sides')}</h2>
          <div>
            {SIDES.map(({ side, href, icons }) => (
              <article key={side} className={side}>
                <small>{k(`${side}.who`)}</small>
                <h3>{k(`${side}.title`)}</h3>
                <ul>
                  {FOUR.map((x, i) => (
                    <li key={x}>
                      <i>
                        <Icon name={icons[i]} size="body" color={side === 'guest' ? brandSurface.ink : brandSurface.flamingo} />
                      </i>
                      {k(`${side}.${x}`)}
                    </li>
                  ))}
                </ul>
                <Go href={href}>{k(`${side}.cta`)}</Go>
              </article>
            ))}
          </div>
        </section>

        {/* The small print: named small, said large. */}
        <section className="print cue sheet" style={{ background: siteStory.paper }}>
          <h2>
            <small>{small}</small>{' '}
            <span className="xl">
              {large}
              <Loupe text={large} />
            </span>
          </h2>
          <dl>
            {(['sub', 'data', 'tips', 'numbers'] as const).map((x, i) => (
              <div key={x} style={vars({ '--i': i })}>
                <dt>{k(`print.${x}.title`)}</dt>
                <dd>{k(`print.${x}.body`)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="earn sheet" style={{ background: categoryColors.orange.soft }}>
          <header>
            <h2 className="lines">{k('money.title')}</h2>
            <p className="p">{k('money.body')}</p>
          </header>
          <dl>
            {EARN.map((p) => (
              <div key={p}>
                <dt>{p === 'guests' ? k('money.guests') : t(`partners.hub.pay.${p}.who`)}</dt>
                <dd className="U">{t(`partners.hub.pay.${p === 'guests' ? 'org' : p}.price`)}</dd>
                <dd>{k(`money.${p}Per`)}</dd>
              </div>
            ))}
          </dl>
          <OnSoft.Provider value>
            <SiteLink href="/partners" label={t('site.about.moneyLink')} chevron />
          </OnSoft.Provider>
        </section>

        <section className="firm sheet dark">
          <div>
            <h2 className="lines">{k('firm.title')}</h2>
            <p className="p">{k('firm.body')}</p>
            <OnSoft.Provider value="ink">
              <SiteLink href={`mailto:${CONTACT}`} label={CONTACT} color={brandSurface.flamingo} chevron />
              <SiteLink href="/legal/imprint" label={k('firm.imprint')} color={brandSurface.flamingo} chevron />
            </OnSoft.Provider>
          </div>
          <dl>
            {FIRM.map(({ key, icon }) => (
              <div key={key}>
                <i>
                  <Icon name={icon} size="body" color={brandSurface.ink} />
                </i>
                <dt>{k(`firm.${key}.q`)}</dt>
                <dd>{k(`firm.${key}.a`)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="name sheet canvas">
          <h2>{t('site.about.nameTitle')}</h2>
          <p className="p">{t('site.about.nameBody')}</p>
        </section>

        <Ending className="doors" scheme="dark">
          <Go className="out" href="/hello">
            <span className="U">{k('doors.out')}</span>
            <span className="btn">{k('doors.outCta')}</span>
          </Go>
          <Go className="in" href="/partners">
            <span className="U">{k('doors.in')}</span>
            <span className="btn">{k('doors.inCta')}</span>
          </Go>
        </Ending>
      </Story>
    </SitePage>
  );
}
