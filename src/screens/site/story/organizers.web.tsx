import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';

import { brandSurface, categoryColors, siteStory } from '@/constants/theme';
import { t } from '@/i18n';

import { linkName } from '../ask-note';
import { JoinBar } from '../join-bar';
import { PARTNER_FAQ } from '../keys';
import { SitePage } from '../shell';
import { Pill } from '../venue-search';
import { Hall, vars } from './art';
import { art, FEED, Film, Friend, glide, Hero, Line, Opening, Phone, Questions, shot, Story, Words } from './kit.web';
import { OrganizerAsk } from './lead';
import { Ending } from './mark.web';
import { Chips, Push, Why } from './why.web';

const k = (key: string, v?: object) => t(`partners.org.${key}`, v);

/**
 * The four friends through the scene's four lines: alone, at odds, voting, agreed. Where each stands per line, in px from
 * the middle, on a wide window and on a phone's. `says`: the line and the words; the last line's are the yes.
 */
const MATES: { n: 0 | 1 | 2 | 3; wide: string; narrow: string; says: [number, string][] }[] = [
  {
    n: 1,
    wide: '0,170|-440,-190|-320,-215|-255,165',
    narrow: '0,150|-120,-240|-120,-245|-130,170',
    says: [
      [0, 'join'],
      [1, 'a'],
      [3, 'yes'],
    ],
  },
  {
    n: 0,
    wide: '900,-200|420,-215|320,-215|-85,165',
    narrow: '400,-270|115,-265|120,-245|-44,170',
    says: [
      [1, 'b'],
      [3, 'in'],
    ],
  },
  {
    n: 2,
    wide: '-900,240|-420,235|-320,225|85,165',
    narrow: '-400,250|-115,255|-120,255|44,170',
    says: [
      [1, 'c'],
      [3, 'sure'],
    ],
  },
  {
    n: 3,
    wide: '900,240|450,240|320,225|255,165',
    narrow: '400,240|104,245|120,255|130,170',
    says: [
      [1, 'd'],
      [3, 'yes'],
    ],
  },
];
const CORNERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;
/** From each corner towards the words in the middle. */
const wires = (from: [number, number], to: [number, number]) => CORNERS.map(([a, b]) => <line key={`${a}${b}`} x1={from[0] * a} y1={from[1] * b} x2={to[0] * a} y2={to[1] * b} />);

/** A quiet chat running by. */
const Chat = ({ seed }: { seed: number }) =>
  Array.from({ length: 9 }, (_, i) => <i key={i} className={(i * 7 + seed) % 3 ? undefined : 'me'} style={vars({ '--w': `${35 + ((i * 37 + seed * 13) % 50)}%` })} />);

const Fact = ({ i, label, value }: { i: number; label: string; value: string }) => (
  <div className="row pop" style={vars({ '--i': i })}>
    {k(`mock.${label}`)}
    <b>{value}</b>
  </div>
);

/**
 * /for-organizers (docs/tech/SITE.md "The partner pages"): people who run events, with or without a Place of their own.
 * The event they type stands on the stage, in every slide and in the form's field.
 */
export function Organizers() {
  const act = useRef<HTMLDivElement>(null);
  const link = useLocalSearchParams<{ organizer?: string; event?: string }>(); // a link we sent ("Personal links")
  const [name, setName] = useState(linkName(link.event));
  // The word goes round the hall once more when the event gets its name.
  const [named, setNamed] = useState(false);
  const event = name.trim();
  const title = event || k('yours');
  const card = (label: string, className = '', style?: object) => (
    <div className={`ev ${className}`} style={style}>
      <small>{label}</small>
      <div className="U">{title}</div>
    </div>
  );

  return (
    <SitePage curtain foot={{ tone: 'ink' }} overlay={<JoinBar top="st-opening" bottom="join" text={k('bar')} cta={k('cta')} />}>
      <Story>
        <Opening>
          <Hero own={brandSurface.gradientSoft} pic="var(--hall)">
            <h1>
              <Words text={k('title')} />
            </h1>
            <p className="p late lines" style={vars({ '--d': '.7s' })}>
              {k('lead')}
            </p>
            <div ref={act} className="act late" style={vars({ '--d': '.82s' })}>
              <Pill
                tone="paper"
                value={name}
                onChangeText={(v) => {
                  setName(v);
                  setNamed(true);
                }}
                onSubmit={() => glide(act.current, '.say')}
                label={k('field')}
                placeholder={k('ask')}
                cta={t('partners.show')}
                maxLength={28}
                autoCorrect={false}
                enterKeyHint="go"
              />
            </div>
            <Hall key={named ? 'named' : 'open'} wave={named} when={k('when')} title={title} />
          </Hero>

          <section className="say four sheet" style={{ background: siteStory.paper }}>
            <div className="pin">
              <div className="wash" />
              <div className="feed chat" aria-hidden="true" style={{ left: '2vw', ...vars({ '--r': '0deg' }) }}>
                <Chat seed={0} />
              </div>
              <div className="feed chat second" aria-hidden="true" style={{ right: '2vw', ...vars({ '--r': '0deg' }) }}>
                <Chat seed={1} />
              </div>
              <svg className="wires" viewBox="-500 -350 1000 700" aria-hidden="true">
                <g className="wid">{wires([235, 165], [170, 112])}</g>
                <g className="nar">{wires([98, 185], [60, 96])}</g>
              </svg>
              {MATES.map((m, i) => (
                <div key={m.n} className="mate" data-wide={m.wide} data-narrow={m.narrow} aria-hidden="true">
                  <Friend n={m.n} />
                  {m.says.map(([at, word]) => (
                    <span key={at} className={at === 3 ? 'bub yes' : 'bub'} data-at={at} style={vars({ '--i': i })}>
                      {k(`say.${word}`)}
                    </span>
                  ))}
                </div>
              ))}
              <Line text={k('lines.alone')} leave="lift" room={20} />
              <Line text={k('lines.four')} leave="lift" />
              <Line text={k('lines.link')} leave="lift" tint={brandSurface.onBlue} />
              <Line text={k('lines.fixed', { event: title })} tint={brandSurface.onBlue} room={22} />
            </div>
          </section>
        </Opening>

        <Film
          steps={[
            {
              title: k('steps.add.title'),
              body: k('steps.add.body'),
              ground: categoryColors.violet.soft,
              picture: (
                <Phone>
                  <div className="t">{k('mock.fresh')}</div>
                  {card(k('when'))}
                  <Fact i={0} label="acts" value={k('mock.actsV')} />
                  <Fact i={1} label="price" value={k('mock.priceV')} />
                  <Fact i={2} label="place" value={k('mock.placeV')} />
                  <Fact i={3} label="tickets" value={k('mock.shop')} />
                  <div className="ok pop" style={vars({ '--i': 5 })}>
                    {k('mock.live')}
                  </div>
                </Phone>
              ),
            },
            {
              title: k('steps.push.title'),
              body: k('steps.push.body'),
              ground: brandSurface.flamingo,
              picture: (
                <>
                  <Phone>
                    <div className="feedtop" style={shot(FEED, 'top/100% auto no-repeat')} />
                    <div className="card">
                      <div className="ph" style={{ background: categoryColors.violet.soft }}>
                        <img className="shop" src={art.speaker} alt="" />
                      </div>
                      <div className="ti">
                        <b>{title}</b>
                        {k('when')} · {k('mock.placeV')}
                      </div>
                    </div>
                    <div className="card">
                      <div className="ph" style={{ background: categoryColors.blue.soft }} />
                    </div>
                  </Phone>
                  {card(k('mock.by'), 'out pop', { top: 436, background: brandSurface.onBlue, ...vars({ '--i': 1 }) })}
                </>
              ),
            },
            {
              title: k('steps.vote.title'),
              body: k('steps.vote.body'),
              ground: categoryColors.yellow.soft,
              picture: (
                <Phone>
                  <div className="t lines">{k('mock.voteTitle')}</div>
                  {card(k('when'))}
                  <div className="vb">
                    <i style={vars({ '--v': 0.95 })} />
                  </div>
                  <div className="faces">
                    {([0, 1, 2, 3] as const).map((n) => (
                      <Friend key={n} n={n} i={n + 1} className="pop" />
                    ))}
                  </div>
                  <div className="ev other">
                    <small>{k('mock.otherWhen')}</small>
                    <b>{k('mock.other')}</b>
                  </div>
                  <div className="vb">
                    <i style={vars({ '--v': 0.1 })} />
                  </div>
                </Phone>
              ),
            },
            {
              title: k('steps.go.title'),
              body: k('steps.go.body'),
              ground: categoryColors.green.soft,
              picture: (
                <>
                  <Phone>
                    <div className="evtop" />
                    <Fact i={0} label="tickets" value={k('mock.shop')} />
                    <Fact i={1} label="group" value={k('mock.groupV')} />
                    <Fact i={2} label="home" value="00:42" />
                    <div className="ok pop" style={vars({ '--i': 4 })}>
                      {k('mock.plan')}
                    </div>
                  </Phone>
                  {card(`${k('when')} · ${k('mock.placeV')}`, 'out', { top: 92 })}
                </>
              ),
            },
          ]}
        />

        <Why
          base="partners.org.why"
          cards={[
            { key: 'once', ground: categoryColors.pink.soft, art: <Chips no={['a', 'b', 'c', 'd'].map((c) => k(`why.channels.${c}`))} words={['mitda']} /> },
            {
              key: 'yes',
              ground: categoryColors.yellow.soft,
              art: (
                <div className="flips">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} style={vars({ '--i': i })}>
                      <i>{k('why.maybe')}</i>
                      <b>{k('say.in')}</b>
                    </span>
                  ))}
                </div>
              ),
            },
            {
              key: 'home',
              ground: categoryColors.green.soft,
              art: (
                <div className="line">
                  <i />
                  <i />
                  <i />
                  <b className="U">00:42</b>
                </div>
              ),
            },
            { key: 'again', ground: categoryColors.blue.soft, art: <Push from={title} text={k('why.push')} /> },
          ]}
        />

        <Questions base="partners.org.faq" keys={PARTNER_FAQ.org} />

        <Ending id="join" className="form dark" scheme="dark">
          <h2 className="lines">{k('end')}</h2>
          <p className="p">{k('endBody')}</p>
          <OrganizerAsk organizer={linkName(link.organizer)} event={name} onEvent={setName} />
        </Ending>
      </Story>
    </SitePage>
  );
}
