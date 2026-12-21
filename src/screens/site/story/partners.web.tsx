import { brandSurface, siteStory } from '@/constants/theme';
import { t } from '@/i18n';

import { CONTACT, SitePage } from '../shell';
import { Disc, vars } from './art';
import { Go, Hero, Story, Words } from './kit.web';
import { HAND, LETTERS } from './wordmark';

const k = (key: string) => t(`partners.hub.${key}`);
const WAYS = [
  { key: 'place', href: '/for-places' },
  { key: 'event', href: '/for-organizers' },
  { key: 'brand', href: '/for-brands' },
] as const;
const PAY = ['guests', 'org', 'places', 'brands'] as const;
// People per evening, Monday to Sunday, as on /for-places (week.tsx): Tuesday's are the group that arrives.
const WEEK = [1, 5, 2, 2, 5, 6, 3];
const TUESDAY = 1;

/**
 * /partners (docs/tech/SITE.md "The partner pages"): the door for everyone who is not a guest. One question, three round
 * answers, each a link to its page, as is its slide further down. Then who pays what, without a price.
 */
export function Partners() {
  return (
    <SitePage curtain foot={{ tone: 'ink' }}>
      <Story>
        <Hero>
          <h1>
            <Words text={k('title')} />
          </h1>
          <div className="discs">
            {WAYS.map((w, i) => (
              <Go key={w.key} href={w.href} className="disc" label={k(`${w.key}.title`)} style={vars({ '--i': i })}>
                <Disc of={w.key} label={k(`${w.key}.name`)} />
              </Go>
            ))}
          </div>
        </Hero>

        <section className="stacks">
          <div className="stack" style={{ background: brandSurface.ink, color: brandSurface.onInk }}>
            <div className="tx">
              <h2>{k('place.title')}</h2>
              <p className="p">{k('place.body')}</p>
              <Go href="/for-places">{t('partners.nav.places')}</Go>
            </div>
            <div className="art wk" aria-hidden="true">
              {WEEK.map((n, day) => (
                <div key={day} className={day === TUESDAY ? 'tu' : undefined}>
                  {Array.from({ length: n }, (_, i) => (
                    <i key={i} style={vars({ '--i': i })} />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="stack" style={{ background: brandSurface.flamingo }}>
            <div className="tx">
              <h2>{k('event.title')}</h2>
              <p className="p">{k('event.body')}</p>
              <Go href="/for-organizers">{t('partners.nav.org')}</Go>
            </div>
            <div className="art">
              <Disc of="event" bare label="20:00" />
            </div>
          </div>
          <div className="stack" style={{ background: siteStory.kinds[0].strong, color: brandSurface.onBlue }}>
            <div className="tx">
              <h2>{k('brand.title')}</h2>
              <p className="p">{k('brand.body')}</p>
              <Go href="/for-brands" className="btn on-brand">
                {t('partners.nav.brand')}
              </Go>
            </div>
            <div className="art">
              <Disc of="brand" bare label="4+" />
            </div>
          </div>
        </section>

        <section className="pay sheet canvas">
          <h2>{k('pay.title')}</h2>
          <dl>
            {PAY.map((who) => (
              <div key={who}>
                <dt>{k(`pay.${who}.who`)}</dt>
                <dd>{k(`pay.${who}.what`)}</dd>
                <dd className="why">{k(`pay.${who}.why`)}</dd>
              </div>
            ))}
          </dl>
          <p className="p">{k('pay.never')}</p>
        </section>

        <section className="end sheet dark">
          <h2 className="lines">{k('end.title')}</h2>
          <p className="p lines">{k('end.body')}</p>
          <a className="btn" href={`mailto:${CONTACT}`}>
            {CONTACT}
          </a>
          {/* The wordmark comes up from below, then the hand says hello. */}
          <svg className="word" viewBox="0 0 3780 1033" aria-hidden="true">
            <path className="let" d={LETTERS} fill={brandSurface.onInk} />
            <g className="hand">
              <g>
                {HAND.map((d) => (
                  <path key={d.slice(0, 12)} d={d} fill={siteStory.hand} />
                ))}
              </g>
            </g>
          </svg>
        </section>
      </Story>
    </SitePage>
  );
}
