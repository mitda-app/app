import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { brandSurface, categoryColors, siteStory } from '@/constants/theme';
import { t } from '@/i18n';

import { linkName } from '../ask-note';
import { JoinBar, jumpTo } from '../join-bar';
import { PARTNER_FAQ } from '../keys';
import { calm } from '../motion';
import { SitePage } from '../shell';
import { Bite, Star, vars } from './art';
import { FEED, Film, Friend, Goods, Hero, Line, MAP, Marked, Opening, Phone, Questions, shot, Story, Turn } from './kit.web';
import { BrandAsk, KINDS } from './lead';
import { Ending } from './mark.web';
import { Talk, Why } from './why.web';

const k = (key: string, v?: object) => t(`partners.brand.${key}`, v);
const SEATS = [0, 1, 2, 3] as const;
/** What the page is about until someone picks (owner, 2026-12-22). */
const FOOD = KINDS.indexOf('food');
// Slide 3: the product on the phone's edge and a line from it to its pin on the map ([x, y] in the picture's 460 × 600).
const PINS = [
  { at: [85, 150], pin: [196, 232] },
  { at: [85, 390], pin: [178, 418] },
  { at: [375, 226], pin: [282, 300] },
  { at: [375, 470], pin: [262, 478] },
] as const;
const REPORT = [
  { key: 'a', count: 141, width: '100%' },
  { key: 'b', count: 98, width: '70%' },
  { key: 'c', count: 73, width: '52%' },
] as const;
// Bubbles in the drink: left in %, size in px, how far they rise.
const BUBBLES = [
  [12, 26, 40],
  [22, 14, 70],
  [34, 18, 55],
  [61, 22, 82],
  [72, 12, 60],
  [83, 30, 48],
  [91, 16, 75],
] as const;

/** Pale ads running past, for the line about them and the phone in the comparison. */
const Ads = ({ n, small }: { n: number; small?: boolean }) =>
  Array.from({ length: n }, (_, i) => (
    <div key={i} style={vars({ '--i': i })}>
      <div className={small ? 'ad small' : 'ad'}>
        {k('ad')}
        <i style={small ? undefined : { height: [110, 170, 80, 140][i % 4] }} />
        <u style={vars({ '--w': `${70 + (i % 3) * 10}%` })} />
        <u style={vars({ '--w': `${40 + (i % 4) * 10}%` })} />
      </div>
    </div>
  ));

/** The ground of "Eine Runde wird …" acts the verb out: a drink sinks, food is bitten into, a goodie is the bag itself. */
const Ground = ({ kind }: { kind: number }) => (
  <div className="flood" aria-hidden="true">
    <div className="body" />
    <div className="fx">
      {kind === 0 ? (
        <>
          <svg className="wv" viewBox="0 0 1600 64" preserveAspectRatio="none">
            <path d="M0 64V34C100 4 200 4 400 34S700 64 800 34S1100 4 1200 34S1500 64 1600 34V64Z" />
          </svg>
          {BUBBLES.map(([x, size, v]) => (
            <i key={x} className="bb" style={{ left: `${x}%`, width: size, height: size, ...vars({ '--v': v }) }} />
          ))}
        </>
      ) : kind === 1 ? (
        <>
          <Bite from="top" />
          <Bite from="left" />
        </>
      ) : (
        <svg viewBox="0 0 300 190">
          <path d="M30 190V120a120 104 0 0 1 240 0v70" fill="none" stroke="var(--k)" strokeWidth="26" strokeLinecap="round" />
        </svg>
      )}
    </div>
  </div>
);

/**
 * /for-brands (docs/tech/SITE.md "The partner pages"): what a brand gains by buying groups a round (docs/tech/CAMPAIGNS.md).
 * The visitor picks what it gives away and the whole page is about that; there is no colour to choose, and the brand's
 * name is only asked at the end (owner, 2026-12-22). Until then a star stands in for its logo.
 * The choice stands on the counter itself, under what it changes, so the button above it is alone (owner, 2026-12-22).
 * The four friends at the counter are the hero's alone: every other picture is its own (owner, 2026-12-21).
 */
export function Brands() {
  const act = useRef<HTMLDivElement>(null);
  // A link we sent (docs/tech/SITE.md "Personal links"): the page is about that brand and what it gives from the start.
  const link = useLocalSearchParams<{ brand?: string; type?: string }>();
  const to = linkName(link.brand);
  const type = KINDS.findIndex((id) => id === link.type);
  const [name, setName] = useState(to);
  const [kind, setKind] = useState(type < 0 ? FOOD : type);
  // Until someone picks, the hero shows all three by itself.
  const [auto, setAuto] = useState(type < 0);
  const brand = name.trim();
  const nouns = KINDS.map((id) => k(`kinds.${id}.noun`));
  const yours = brand || k('yours');
  const mark = brand ? brand[0].toUpperCase() : undefined;
  const { strong, ground } = siteStory.kinds[kind];
  useEffect(() => {
    if (!auto || calm()) return;
    let id: ReturnType<typeof setInterval>;
    // It turns only while the hero is on screen; the page below it is about food.
    const seen = new IntersectionObserver(([e]) => {
      clearInterval(id);
      if (e.isIntersecting) id = setInterval(() => document.hidden || setKind((n) => (n + 1) % KINDS.length), siteStory.turn);
      else setKind(FOOD);
    });
    seen.observe(act.current!);
    return () => {
      seen.disconnect();
      clearInterval(id);
    };
  }, [auto]);

  const choose = (i: number) => {
    setAuto(false);
    setKind(i);
  };
  const goods = <Goods kind={kind} mark={mark} />;
  const logo = (
    <span className="lg">
      {mark ?? (
        <svg viewBox="-12 -12 24 24" width="22" height="22">
          <Star x={0} y={0} size={20} fill="currentColor" />
        </svg>
      )}
    </span>
  );

  return (
    <SitePage curtain foot={{ tone: 'paper', ground }} overlay={<JoinBar top="st-opening" bottom="join" text={k('bar', { brand: yours })} cta={k('cta')} />}>
      <Story style={vars({ '--k': strong, '--ks': ground })}>
        <Opening>
          <Hero pic="var(--scene)">
            <h1>
              <span className="w" style={vars({ '--i': 0 })}>
                {`${k('round')} `}
              </span>
              <span className="w" style={vars({ '--i': 2 })}>
                <Turn words={nouns} now={kind} />
              </span>
              <br />
              <span className="w" style={vars({ '--i': 4 })}>
                {`${k('on')} `}
              </span>
              <span className={to ? 'w long' : 'w'} style={vars({ '--i': 6 })}>
                {to || k('you')}.
              </span>
            </h1>
            <p className="p late" style={vars({ '--d': '.55s' })}>
              {k('lead')}
            </p>
            <div ref={act} className="late" style={vars({ '--d': '.65s' })}>
              <button type="button" className="btn" onClick={() => jumpTo('join')}>
                {k('cta')}
              </button>
            </div>
            <div className="scene">
              <div className="seats" aria-hidden="true">
                {SEATS.map((n) => (
                  <div key={n} className="seat">
                    <Friend n={n} i={n} />
                    <Goods kind={kind} mark={mark} i={n} />
                  </div>
                ))}
              </div>
              <div className="bar">
                <div className="seg" role="group" aria-label={k('pick')}>
                  {KINDS.map((id, i) => (
                    <button key={id} type="button" aria-pressed={i === kind} onClick={() => choose(i)}>
                      {k(`kinds.${id}.pick`)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Hero>

          <section className="say sheet" data-kind={kind} style={{ background: siteStory.paper }}>
            <div className="pin">
              <div className="feed" aria-hidden="true" style={{ left: -46, ...vars({ '--r': '-7deg' }) }}>
                <Ads n={5} />
              </div>
              <div className="feed second" aria-hidden="true" style={{ right: -46, ...vars({ '--r': '6deg' }) }}>
                <Ads n={5} />
              </div>
              <Ground kind={kind} />
              <Line text={k('lines.ads')} leave="wipe" tint={siteStory.greys[1]} />
              <Line text={k('lines.round', { verb: k(`kinds.${KINDS[kind]}.verb`) })} tint="var(--k)" on={brandSurface.onBlue} />
            </div>
          </section>

          <section className="cmp sheet canvas">
            <h2>{k('compare.title')}</h2>
            <div className="cols">
              <div className="col">
                <h3>{k('compare.poster.name')}</h3>
                <div className="shot" aria-hidden="true">
                  <div className="board">{yours}</div>
                  <div className="walk">
                    {[92, 74, 92, 82, 92, 70, 92].map((height, i) => (
                      <i key={i} style={{ height }} />
                    ))}
                  </div>
                </div>
                <p className="a">{k('compare.poster.what')}</p>
              </div>
              <div className="col" style={vars({ '--i': 1 })}>
                <h3>{k('compare.online.name')}</h3>
                <div className="shot" aria-hidden="true">
                  <div className="tel">
                    <div className="run">
                      <Ads n={9} small />
                    </div>
                  </div>
                </div>
                <p className="a">{k('compare.online.what')}</p>
              </div>
              <div className="col us" style={vars({ '--i': 2 })}>
                <h3>{k('compare.round.name')}</h3>
                <div className="shot solo" aria-hidden="true">
                  <Friend n={3} />
                  {goods}
                  <span className="tagc" style={{ left: '7%', top: '10%' }}>
                    {k('compare.when')}
                  </span>
                  <span className="tagc" style={{ right: '7%', top: '3%', ...vars({ '--i': 1 }) }}>
                    {t('partners.bar')}
                  </span>
                  <span className="tagc" style={{ right: '5%', top: '36%', ...vars({ '--i': 2 }) }}>
                    {k('compare.people')}
                  </span>
                </div>
                <p className="a">{k('compare.round.what')}</p>
              </div>
            </div>
          </section>
        </Opening>

        <Film
          steps={[
            {
              title: k('steps.seen.title'),
              body: k('steps.seen.body'),
              ground: categoryColors.violet.soft,
              picture: (
                <Phone>
                  <div className="feedtop" style={shot(FEED, 'top/100% auto no-repeat')} />
                  <div className="card">
                    <div className="ph">
                      {[0, 1, 2].map((i) => (
                        <Goods key={i} kind={kind} mark={mark} />
                      ))}
                    </div>
                    <div className="ti">
                      <b>{t('partners.bar')}</b>
                      {t('partners.open')}
                    </div>
                    <div className="hem">
                      <span className="U">4+</span>
                      <span>
                        {k('round')} {nouns[kind]}
                        <small>
                          {k('on')} {yours}
                        </small>
                      </span>
                      {logo}
                    </div>
                  </div>
                  <div className="card">
                    <div className="ph" style={{ background: categoryColors.blue.soft }} />
                  </div>
                </Phone>
              ),
            },
            {
              title: k(`steps.${KINDS[kind] === 'goodie' ? 'kept' : 'tried'}.title`),
              body: k(`steps.${KINDS[kind] === 'goodie' ? 'kept' : 'tried'}.body`),
              ground: brandSurface.flamingo,
              picture: (
                <div className="fan">
                  {[-36, -12, 12, 36].map((a) => (
                    <Goods key={a} kind={kind} mark={mark} style={vars({ '--a': a })} />
                  ))}
                </div>
              ),
            },
            {
              title: k('steps.door.title'),
              body: k('steps.door.body'),
              ground: categoryColors.yellow.soft,
              picture: (
                <>
                  <Phone style={shot(MAP, 'center/cover')} />
                  <svg className="thr" viewBox="0 0 460 600">
                    {[brandSurface.onBlue, 'var(--k)'].map((stroke, w) =>
                      PINS.map(({ at: [x, y], pin: [u, v] }, i) => (
                        <path
                          key={`${w}.${i}`}
                          pathLength={1}
                          stroke={stroke}
                          strokeWidth={w ? 5 : 10}
                          style={vars({ '--d': i * 0.15 })}
                          d={`M${x} ${y}C${Math.floor((x + u) / 2)} ${y} ${u} ${Math.floor((y + v) / 2) - 20} ${u} ${v}`}
                        />
                      )),
                    )}
                    {PINS.map(({ pin: [u, v] }) => (
                      <g key={u}>
                        <path className="m" d={`M${u} ${v + 4}c-5-9-17-16-17-29a17 17 0 0 1 34 0c0 13-12 20-17 29z`} />
                        <circle className="m2" cx={u} cy={v - 25} r="6" />
                      </g>
                    ))}
                  </svg>
                  {PINS.map(({ at: [x, y] }, i) => (
                    <span key={y} className="pinn pop" style={{ left: x - 38, top: y - 38, ...vars({ '--i': i }) }}>
                      {goods}
                    </span>
                  ))}
                </>
              ),
            },
            {
              title: k('steps.counted.title'),
              body: k('steps.counted.body'),
              ground: brandSurface.ink,
              light: brandSurface.onInk,
              picture: (
                <div className="rep">
                  <header>
                    {logo}
                    <span>{yours}</span>
                    <em>{t('partners.example')}</em>
                  </header>
                  <div className="big">
                    <span className="U" data-count="312">
                      312
                    </span>
                    <span>{k('report.of')}</span>
                  </div>
                  <div className="meter">
                    <i />
                  </div>
                  <p className="sum">{k('report.people')}</p>
                  {REPORT.map((r, i) => (
                    <div key={r.key} className="r">
                      <span>{r.key === 'a' ? t('partners.bar') : k(`report.${r.key}`)}</span>
                      <i style={{ width: r.width, ...vars({ '--i': i }) }} />
                      <b>{r.count}</b>
                    </div>
                  ))}
                </div>
              ),
            },
          ]}
        />

        <Why
          base="partners.brand.why"
          cards={[
            {
              key: 'hand',
              ground,
              art: (
                <div className="trio">
                  {[0, 1, 2].map((i) => (
                    <Goods key={i} kind={kind} mark={mark} i={i} />
                  ))}
                </div>
              ),
            },
            { key: 'love', ground: categoryColors.pink.soft, art: <Talk says={[k('why.say.a'), k('why.say.b'), k('why.say.c')]} /> },
            {
              key: 'memory',
              ground: categoryColors.yellow.soft,
              art: (
                <svg className="table" viewBox="0 0 240 240">
                  <circle cx="120" cy="120" r="72" fill={brandSurface.ink} />
                  {([[120, 20], [220, 120], [120, 220], [20, 120]] as const).map(([x, y], i) => (
                    <circle key={i} className="it" style={vars({ '--i': i })} cx={x} cy={y} r="20" fill={brandSurface.plum} />
                  ))}
                  <circle cx="120" cy="120" r="44" fill="var(--k)" />
                  <Star x={120} y={120} size={48} fill={brandSurface.onBlue} />
                </svg>
              ),
            },
            {
              key: 'young',
              ground: categoryColors.blue.soft,
              art: (
                <svg className="spread" viewBox="0 0 520 200">
                  {[36, 100, 164].map((y, i) => (
                    <g key={y}>
                      <path d={`M60 100L230 ${y}`} style={vars({ '--i': 0 })} />
                      {[-24, 0, 24].map((d) => (
                        <path key={d} d={`M230 ${y}L450 ${y + d}`} style={vars({ '--i': 2 })} />
                      ))}
                      <circle className="it" cx="230" cy={y} r="17" style={vars({ '--i': 5 + i })} />
                      {[-24, 0, 24].map((d, j) => (
                        <circle key={d} className="it" cx="450" cy={y + d} r="10" style={vars({ '--i': 12 + i * 3 + j })} />
                      ))}
                    </g>
                  ))}
                  <circle cx="60" cy="100" r="34" />
                  <Star x={60} y={100} size={36} fill={brandSurface.onBlue} />
                </svg>
              ),
            },
          ]}
        />

        <Questions base="partners.brand.faq" keys={PARTNER_FAQ.brand} />

        <Ending id="join" className="form brand">
          <h2>
            <Marked text={brand ? k('end', { brand, noun: nouns[kind] }) : k('endYou', { noun: nouns[kind] })} mark={(w) => <Turn words={nouns.map((n) => w.replace(nouns[kind], n))} now={kind} />} />
          </h2>
          <p className="p">{k('endBody')}</p>
          <BrandAsk kind={KINDS[kind]} onKind={(id) => choose(KINDS.indexOf(id))} brand={name} onBrand={setName} />
        </Ending>
      </Story>
    </SitePage>
  );
}
