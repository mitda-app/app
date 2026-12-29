import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { OnSoft } from '@/components/themed-text';
import { brandSurface, categoryColors, control } from '@/constants/theme';
import { t } from '@/i18n';

import { calm } from '../motion';
import { Waitlist } from '../waitlist';
import { vars } from './art';
import { Film, Friend, Phone, Story } from './kit.web';
import { Ending } from './mark.web';
import { Six } from './six.web';

const k = (key: string, v?: object) => t(`site.hello.${key}`, v);

const OPTIONS = [
  { key: 'concert', icon: 'catMusic', ground: categoryColors.violet.soft },
  { key: 'quiz', icon: 'catQuiz', ground: categoryColors.yellow.soft },
  { key: 'market', icon: 'catMarket', ground: categoryColors.green.soft },
] as const;
/** Who votes for what, round by round: the first is the winner, with three of four. */
const ROUNDS = [
  [1, 0, 1, 1],
  [2, 1, 2, 2],
  [0, 0, 1, 0],
] as const;
const VOTERS = ['lena', 'max', 'you', 'jule'] as const;
const BEAT = 750; // ms from one vote to the next
const RESULT = 5; // beats 0 to 4: so many votes are in
const BACK = 6; // the three come back before the next round
const WAIT = [1100, BEAT, BEAT, BEAT, 1100, 3600, 900]; // ms a beat stands

type Who = 0 | 1 | 2 | 3;
/** Someone who votes: their face and name. */
const Voter = ({ v }: { v: Who }) => (
  <span className={v === 2 ? 'you' : undefined}>
    <i>
      <Friend n={v} />
    </i>
    <em>{k(`vote.${VOTERS[v]}`)}</em>
  </span>
);

/**
 * The vote, as space (owner, 2026-12-22: nobody taps a mock-up): three ideas share one card beside the words, every vote
 * pushes its own taller, and the winner grows over the other two. It plays round after round while it is in sight.
 * Only the coloured cards change their size, all on one curve; what stands in them fades, it never jumps to a new place.
 */
function Vote() {
  const box = useRef<HTMLElement>(null);
  const [{ round, beat }, setAt] = useState({ round: 0, beat: 0 });
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    // Reduced motion: the result, standing.
    const io = new IntersectionObserver(([e]) => (calm() ? setAt({ round: 0, beat: RESULT }) : setSeen(e.isIntersecting)), { threshold: 0.45 });
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!seen) return;
    const id = setTimeout(() => setAt(beat < BACK ? { round, beat: beat + 1 } : { round: (round + 1) % ROUNDS.length, beat: 0 }), WAIT[beat]);
    return () => clearTimeout(id);
  }, [seen, round, beat]);
  const all = ROUNDS[round].map((to, v) => ({ to, v: v as Who }));
  const votes = beat === BACK ? [] : all.slice(0, beat);
  const share = OPTIONS.map((_, i) => 1 + votes.filter((x) => x.to === i).length * 0.35);
  const sum = share.reduce((a, b) => a + b);
  return (
    <section ref={box} className="vote sheet dark">
      <header>
        <h2 className="lines">{k('vote.title')}</h2>
        <p className="p">{k('vote.body')}</p>
      </header>
      <div className={beat === RESULT ? 'field done' : 'field'} aria-hidden="true">
        {OPTIONS.map((o, i) => {
          const won = beat === RESULT && ROUNDS[round][0] === i;
          const top = (share.slice(0, i).reduce((a, b) => a + b, 0) / sum) * 100;
          return (
            <div key={o.key} className={won ? 'won' : undefined} style={{ background: o.ground, top: won ? '0%' : `${top}%`, height: won ? '100%' : `calc(${(share[i] / sum) * 100}% - 10px)` }}>
              <div className="what">
                <small>
                  <Icon name="time" size="body" color={brandSurface.ink} />
                  {k(`vote.${o.key}T`)}
                </small>
                <small className="fixed">
                  <Icon name="checked" size="body" color={brandSurface.ink} />
                  {k('vote.done')}
                </small>
                <b className="U">{k(`vote.${o.key}`)}</b>
              </div>
              <div className="tags">{votes.map(({ to, v }) => (to === i ? <Voter key={`${round}.${v}`} v={v} /> : null))}</div>
              <div className="tags group">{all.map(({ to, v }) => (to === i ? <Voter key={v} v={v} /> : null))}</div>
              <span className="glyph">
                <Icon name={o.icon} size="illustration" color={brandSurface.ink} />
              </span>
            </div>
          );
        })}
        <em>{k('vote.example')}</em>
      </div>
    </section>
  );
}

const REASONS = [
  { key: 'free', icon: 'costs', ground: categoryColors.pink.soft },
  { key: 'money', icon: 'tickets', ground: categoryColors.yellow.soft },
  { key: 'you', icon: 'solo', ground: categoryColors.green.soft },
  { key: 'data', icon: 'shield', ground: categoryColors.blue.soft },
] as const;

/** Why it is for them: four plain cards (owner, 2026-12-22: "a bit more conventional"). */
const Reasons = () => (
  <section className="reasons cue sheet canvas">
    <header>
      <h2 className="lines">{k('why.title')}</h2>
      <p className="p">{k('why.lead')}</p>
    </header>
    <ul>
      {REASONS.map((r, i) => (
        <li key={r.key} style={{ background: r.ground, ...vars({ '--i': i }) }}>
          <Icon name={r.icon} size="art" color={brandSurface.ink} />
          <div>
            <h3>{k(`why.${r.key}.title`)}</h3>
            <p>{k(`why.${r.key}.body`)}</p>
          </div>
        </li>
      ))}
    </ul>
  </section>
);

const TODAY = [
  ['market', '18:00', 'green'],
  ['quiz', '19:30', 'yellow'],
  ['music', '20:00', 'violet'],
  ['theater', '20:15', 'pink'],
  ['film', '21:00', 'blue'],
] as const;
const TIPS = [
  ['a', 'violet'],
  ['b', 'green'],
  ['c', 'yellow'],
  ['d', 'blue'],
] as const;

/**
 * The start page's story between its hero and its questions (docs/tech/SITE.md): the evening everyone knows as a board game nobody gets
 * out of, the vote that settles it, what an evening with mitda has in it, and why it is for them. No real event, no number of ours: it is the
 * same before and after launch.
 */
export function HelloStory() {
  return (
    <Story>
      <Six />

      <Vote />

      <Film
        steps={[
          {
            title: k('steps.find.title'),
            body: k('steps.find.body'),
            ground: categoryColors.violet.soft,
            picture: (
              <Phone>
                <div className="t">{t('site.hero.cta')}</div>
                <div className="agenda">
                  {TODAY.map(([what, at, family], i) => (
                    <div key={what} className="pop" style={{ background: categoryColors[family].soft, ...vars({ '--i': i }) }}>
                      <b className="U">{at}</b>
                      {t(`category.${what}`)}
                    </div>
                  ))}
                </div>
              </Phone>
            ),
          },
          {
            title: k('steps.deal.title'),
            body: k('steps.deal.body'),
            ground: categoryColors.orange.soft,
            picture: (
              <Phone className="live">
                <small>{t('redeem.live.heading')}</small>
                <div className="mint round">
                  <b className="U">{k('mock.animal')}</b>
                  {t('sign.mint')}
                </div>
                <b className="U">{k('mock.round')}</b>
                <small>{t('redeem.people', { count: 4 })}</small>
              </Phone>
            ),
          },
          {
            title: k('steps.home.title'),
            body: k('steps.home.body'),
            ground: brandSurface.ink,
            light: brandSurface.onInk,
            picture: (
              <div className="rep trip">
                <span>{k('mock.last')}</span>
                <b className="U">00:42</b>
                <ol>
                  {(['a', 'b', 'c'] as const).map((s, i) => (
                    <li key={s} style={vars({ '--i': i })}>
                      {k(`mock.stops.${s}`)}
                    </li>
                  ))}
                </ol>
              </div>
            ),
          },
          {
            title: k('steps.drop.title'),
            body: k('steps.drop.body'),
            ground: brandSurface.flamingo,
            picture: (
              <>
                {TIPS.map(([tip, family], i) => (
                  <div key={tip} className="tip" style={{ background: categoryColors[family].soft, ...vars({ '--i': i, '--a': i % 2 ? 2.5 : -2.5 }) }}>
                    <b className="U">{k(`mock.tips.${tip}`)}</b>
                  </div>
                ))}
              </>
            ),
          },
        ]}
      />

      <Reasons />
    </Story>
  );
}

/** The start page's end: the wordmark, then the question and the one action. */
export function HelloEnd({ onGo }: { onGo?: () => void }) {
  return (
    <Story again>
      <Ending className="hi flam">
        <h2>{t('site.closing.title')}</h2>
        {onGo ? null : <p className="p">{t('site.wait.soon')}</p>}
        <div className="act">
          <OnSoft.Provider value>{onGo ? <Button label={t('site.closing.cta')} onPress={onGo} style={{ minHeight: control.lg, alignSelf: 'center' }} /> : <Waitlist center id="join" />}</OnSoft.Provider>
        </div>
      </Ending>
    </Story>
  );
}
