import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { OnSoft } from '@/components/themed-text';
import { brandSurface, categoryColors, siteStory } from '@/constants/theme';
import { t } from '@/i18n';
import { weekdayName } from '@/utils/format';

import { linkName } from '../ask-note';
import { JoinBar, jumpTo } from '../join-bar';
import { PARTNER_FAQ } from '../keys';
import { Band, CONTACT, SiteLink, SitePage } from '../shell';
import { VenueCost } from '../venue-cost';
import { VenueSearch } from '../venue-search';
import { Product, TableTop, vars } from './art';
import { PlaceLinkBand } from './link.web';
import { Ending } from './mark.web';
import { Push, Rows, Why } from './why.web';
import { art, FEED, Film, Friend, Hero, Line, Marked, Opening, Phone, Questions, shot, Story } from './kit.web';

const k = (key: string, v?: object) => t(`partners.places.${key}`, v);
const DAYS = [1, 2, 3, 4, 5, 6, 7];
const TUESDAY = 2;
// An example week, Monday to Sunday: who is there without mitda, and the groups of the report. The picked evening is always the empty one that fills.
const PEOPLE = [1, 1, 2, 2, 5, 6, 3];
const ARRIVE = 5;
const GROUPS = [1, 1, 1, 2, 3, 4, 1];
const FILLED = 6;

/**
 * The scene's four lines: free tables, a group that does not know where to go, the gap between them, the group at the
 * table. Where each stands per line: x, y in px from the middle and its size, on a wide window and on a phone (scroll.ts).
 */
const MATES: { n: 0 | 1 | 2 | 3; wide: string; narrow: string; says: string }[] = [
  { n: 1, wide: '-900,-190|-430,-235|-420,160,.8|-98,200,.58', narrow: '-400,-240|-118,-255|-146,148,.7|-78,190,.62', says: 'a' },
  { n: 0, wide: '900,-200|400,-245|-310,160,.8|0,102,.58', narrow: '400,-270|110,-270|-84,148,.7|0,112,.62', says: 'b' },
  { n: 2, wide: '-900,200|-440,225|-420,258,.8|0,298,.58', narrow: '-400,190|-120,175|-146,212,.7|0,268,.62', says: 'c' },
  { n: 3, wide: '900,200|430,215|-310,258,.8|98,200,.58', narrow: '400,190|102,165|-84,212,.7|78,190,.62', says: 'd' },
];
const TABLE = { wide: '0,250,.8|0,560,.8|330,209,.86|0,200,1', narrow: '0,235,.62|0,480,.6|92,180,.62|0,190,.8' };
// The other free tables, round the words: left and top in % of the window.
const TABLES = [
  [9, 16],
  [30, 7],
  [70, 7],
  [91, 16],
  [7, 58],
  [93, 58],
  [24, 88],
  [76, 88],
] as const;

/**
 * /for-places (docs/tech/SITE.md "The partner pages"): the pitch an owner reads after a visit. The week in the hero is
 * the control: they tap the evening that is empty at theirs and type their Place's name, and the page is about both. The
 * one action is that name, which leads to /for-places/start (venue-start.tsx).
 */
export function Places() {
  const link = useLocalSearchParams<{ place?: string; day?: string }>(); // a link we sent ("Personal links")
  const [picked, setPicked] = useState(DAYS.find((d) => d === Number(link.day)) ?? TUESDAY);
  const [name, setName] = useState(linkName(link.place));
  const day = weekdayName(picked, 'long');
  const place = name.trim() || k('yours');
  const groups = GROUPS.map((n, i) => (i + 1 === picked ? FILLED : n));
  let word = 0;

  return (
    <SitePage curtain foot={{ tone: 'paper', ground: brandSurface.flamingo }} overlay={<JoinBar top="st-opening" bottom="join" text={t('site.venues.bar')} cta={t('site.venues.cta')} />}>
      <Story style={vars({ '--k': brandSurface.plum, '--ks': categoryColors.orange.soft })}>
        <Opening>
          <Hero own={brandSurface.ink} nav="ink" pic="calc(var(--nights) + 64px)">
            <h1>
              <Marked
                text={k('title', { day })}
                word={(w) => (
                  <span className="w" style={vars({ '--i': word++ })}>
                    {w}
                  </span>
                )}
                mark={(w) => (
                  <span key={w} className="kind day hit">
                    {w}
                  </span>
                )}
              />
            </h1>
            <p className="p late" style={vars({ '--d': '.5s' })}>
              {k('lead')}
            </p>
            <div className="act late" style={vars({ '--d': '.62s' })}>
              <VenueSearch tone="paper" name={name} onName={setName} day={picked} bare />
            </div>
            <div className="week late" role="group" aria-label={k('pick')} style={vars({ '--d': '.74s' })}>
              <p className="ask">{k('pick')}</p>
              <div className="nights">
                {DAYS.map((d) => {
                  const on = d === picked;
                  return (
                    <button key={d} type="button" aria-pressed={on} aria-label={weekdayName(d, 'long')} onClick={() => setPicked(d)}>
                      <span>{weekdayName(d)}</span>
                      <span className="tube">
                        {Array.from({ length: on ? ARRIVE : PEOPLE[d - 1] }, (_, i) => (
                          <i key={on ? `on${i}` : i} style={vars({ '--i': i })} />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </Hero>

          <section className="say four sheet" style={{ background: siteStory.paper }}>
            <div className="pin">
              <div className="wash" />
              <div className="tables" aria-hidden="true">
                {TABLES.map(([left, top]) => (
                  <div key={`${left}.${top}`} style={{ left: `${left}%`, top: `${top}%` }}>
                    <TableTop />
                  </div>
                ))}
              </div>
              <svg className="wires" viewBox="-500 -350 1000 700" aria-hidden="true">
                <g className="wid">
                  <line x1={-235} y1={209} x2={215} y2={209} />
                </g>
                <g className="nar">
                  <line x1={-44} y1={180} x2={14} y2={180} />
                </g>
              </svg>
              <div className="mate top" data-wide={TABLE.wide} data-narrow={TABLE.narrow} aria-hidden="true">
                <TableTop />
                <span className="house">
                  <b className="U">4+</b>
                  {k('deal')}
                </span>
              </div>
              {MATES.map((m, i) => (
                <div key={m.n} className="mate" data-wide={m.wide} data-narrow={m.narrow} aria-hidden="true">
                  <Friend n={m.n} />
                  <span className="bub" data-at={1} style={vars({ '--i': i })}>
                    {k(`say.${m.says}`)}
                  </span>
                </div>
              ))}
              <Line text={k('lines.room', { day })} leave="lift" />
              <Line text={k('lines.where')} leave="lift" />
              <Line text={k('lines.reason')} leave="lift" tint={brandSurface.onBlue} room={26} />
              <Line text={k('lines.deal')} tint={brandSurface.onBlue} room={28} />
            </div>
          </section>
        </Opening>

        <Film
          steps={[
            {
              title: k('steps.set.title'),
              body: k('steps.set.body'),
              ground: categoryColors.orange.soft,
              picture: (
                <Phone>
                  <div className="t">{k('mock.deal')}</div>
                  <div className="tiers">
                    {[4, 8].map((n, i) => (
                      <div key={n} className="pop" style={vars({ '--i': i * 2 })}>
                        <b className="U">{n}+</b>
                        {k(`mock.tier${n}`)}
                      </div>
                    ))}
                  </div>
                  {[
                    ['evening', day],
                    ['time', '18:00–21:00'],
                    ['limit', k('mock.limitV')],
                  ].map(([label, value], i) => (
                    <div key={label} className="row pop" style={vars({ '--i': 4 + i })}>
                      {k(`mock.${label}`)}
                      <b>{value}</b>
                    </div>
                  ))}
                  <div className="ok pop" style={vars({ '--i': 8 })}>
                    {t('partners.org.mock.live')}
                  </div>
                </Phone>
              ),
            },
            {
              title: k('steps.found.title'),
              body: k('steps.found.body'),
              ground: categoryColors.violet.soft,
              picture: (
                <Phone>
                  <div className="feedtop" style={shot(FEED, 'top/100% auto no-repeat')} />
                  <div className="card">
                    <div className="ph">
                      <img className="shop" src={art.shop} width={438} height={480} alt="" />
                    </div>
                    <div className="ti">
                      <b>{place}</b>
                      {t('partners.open')}
                    </div>
                    <div className="hem">
                      <span className="U">4+</span>
                      <span>{k('mock.tier4')}</span>
                    </div>
                  </div>
                  <div className="card">
                    <div className="ph" style={{ background: categoryColors.blue.soft }} />
                  </div>
                </Phone>
              ),
            },
            {
              title: k('steps.check.title'),
              body: k('steps.check.body'),
              ground: categoryColors.green.soft,
              picture: (
                <>
                  <Phone className="live">
                    <small>{t('redeem.live.heading')}</small>
                    <div className="mint round">
                      <b className="U">{k('mock.animal')}</b>
                      {t('sign.mint')}
                    </div>
                    <b className="U">{k('mock.tier4')}</b>
                    <small>{t('redeem.people', { count: 6 })}</small>
                  </Phone>
                  {/* The sign on the guest's phone and the one in Mein Place are the same: that is the whole check. */}
                  <svg className="thr" viewBox="0 0 460 600">
                    <path pathLength={1} stroke="var(--ink)" strokeWidth={5} style={vars({ '--d': 0.1 })} d="M130 232C34 246 24 340 60 446" />
                  </svg>
                  <div className="ours">
                    <span className="mint" />
                    <span>
                      <small>{k('mock.today')}</small>
                      <b className="U">{k('mock.animal')}</b>
                    </span>
                    <em className="pop" style={vars({ '--i': 6 })}>
                      {k('mock.match')}
                    </em>
                  </div>
                </>
              ),
            },
            {
              title: k('steps.see.title'),
              body: k('steps.see.body'),
              ground: brandSurface.ink,
              light: brandSurface.onInk,
              picture: (
                <div className="rep">
                  <header>
                    <span className="lg">{place[0].toUpperCase()}</span>
                    <span>{place}</span>
                    <em>{t('partners.example')}</em>
                  </header>
                  <div className="big">
                    <span key={picked} className="U" data-count={groups.reduce((a, b) => a + b)}>
                      {groups.reduce((a, b) => a + b)}
                    </span>
                    <span>{k('mock.groups')}</span>
                  </div>
                  <div className="bars">
                    {groups.map((n, i) => (
                      <div key={i} className={i + 1 === picked ? 'on-day' : undefined}>
                        <b>{n}</b>
                        <i style={vars({ '--h': n / FILLED, '--i': i })} />
                        {weekdayName(i + 1)}
                      </div>
                    ))}
                  </div>
                </div>
              ),
            },
          ]}
        />

        <Why
          base="partners.places.why"
          cards={[
            {
              key: 'four',
              ground: categoryColors.yellow.soft,
              art: (
                <svg className="glasses" viewBox="0 0 520 170">
                  {[0, 1, 2, 3].map((i) => (
                    <g key={i} style={vars({ '--i': i })}>
                      <path d={`M${96 + i * 128} 6l-22 62`} stroke={brandSurface.ink} strokeWidth="8" strokeLinecap="round" />
                      <path d={`M${20 + i * 128} 34h96l-12 124q-1 10-11 10h-50q-10 0-11-10z`} fill={brandSurface.onBlue} />
                      <path d={`M${24 + i * 128} 70h88l-8 88q-1 10-11 10h-50q-10 0-11-10z`} fill={siteStory.kinds[i % 3].strong} />
                    </g>
                  ))}
                </svg>
              ),
            },
            {
              key: 'full',
              ground: categoryColors.pink.soft,
              art: (
                <svg className="pane" viewBox="0 0 520 190">
                  <rect x="8" y="8" width="330" height="190" rx="26" fill={brandSurface.ink} />
                  <rect x="24" y="24" width="298" height="190" rx="14" fill={siteStory.art.cap} />
                  {[66, 124, 182, 240].map((x) => (
                    <circle key={x} cx={x + 20} cy="152" r="25" fill={brandSurface.ink} />
                  ))}
                  {[392, 462].map((x, i) => (
                    <circle key={x} className="come" cx={x} cy="152" r="25" fill={brandSurface.plum} style={vars({ '--i': i })} />
                  ))}
                </svg>
              ),
            },
            {
              key: 'found',
              ground: categoryColors.green.soft,
              art: (
                <Rows
                  rows={[
                    [k('why.first'), k('why.firstV')],
                    [k('mock.tier4'), '4+'],
                  ]}
                />
              ),
            },
            { key: 'again', ground: categoryColors.blue.soft, art: <Push from={place} text={k('why.push')} /> },
          ]}
        />

        <PlaceLinkBand place={place} />

        <section className="cost sheet canvas">
          <Band>
            <VenueCost onJoin={() => jumpTo('join')} />
          </Band>
        </section>

        <section className="duo cue sheet" style={{ background: categoryColors.yellow.soft }}>
          <div>
            <h2>{k('brand.title')}</h2>
            <p className="p">{k('brand.body')}</p>
          </div>
          <div className="trio" aria-hidden="true">
            {siteStory.kinds.map((_, i) => (
              <span key={i} className="ob" style={vars({ '--i': i })}>
                <Product kind={i} />
              </span>
            ))}
          </div>
        </section>

        <Questions base="partners.places.faq" keys={PARTNER_FAQ.places} links={{ bound: { href: '/legal/partners', label: k('terms') } }} />

        <Ending id="join" className="flam">
          <h2 className="lines">{k('end')}</h2>
          <p className="p">{k('endBody')}</p>
          <div className="act">
            <OnSoft.Provider value>
              <VenueSearch tone="paper" center name={name} onName={setName} day={picked} />
            </OnSoft.Provider>
          </div>
          <OnSoft.Provider value>
            <SiteLink href={`mailto:${CONTACT}`} label={t('site.venues.mail')} chevron />
          </OnSoft.Provider>
        </Ending>
      </Story>
    </SitePage>
  );
}
