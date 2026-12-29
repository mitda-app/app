// A hub page (docs/tech/SEO.md "Hub pages"; mock-up docs/design/mockups/hub-pages-2.html): the question people type as
// the headline, the answer as the sentence under it, and a picture made of what is on. All of it from `core.ts`.
import { Stack, useRouter, type Href } from 'expo-router';
import { Fragment, useState, type ReactNode } from 'react';

import { CITY_TZ, wallClock } from '@convex/lib/time';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { JsonLd } from '@/components/json-ld';
import { categoryIcons, Media } from '@/components/media';
import { useHydrated } from '@/components/motion';
import { OnSoft } from '@/components/themed-text';
import { brandSurface, categoryColor, categoryColors, control, siteStory } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { teaserFor } from '@/screens/feed/event-card';
import { FilmPoster, filmLine, kinotagText, timeLine } from '@/screens/kino/parts';
import { launched } from '@/utils/app-links';
import { categoryWords, type Category } from '@/utils/categories';
import { formatDate, formatDay, formatDayLong, formatDayMonth, formatPrice, formatPriceLevel, formatRun, formatShort, formatTime, nightKey } from '@/utils/format';
import { clearPlan, togglePlan, type PlanFace } from '@/utils/plan-tray';
import { hubLd } from '@/utils/structured-data';

import { JoinBar, jumpTo } from '../join-bar';
import { Lost } from '../lost';
import { Css } from '../motion';
import { Band, Faq, Pitch, SitePage } from '../shell';
import { vars } from '../story/art';
import { Friend, Go, Hero, Opening, Story, Words } from '../story/kit.web';
import { Ending } from '../story/mark.web';
import { Waitlist } from '../waitlist';
import { FEW, HURRY, hubPath, openNow, pictureOf, postersOf, type Hub, type Item, type Page, type Picture, type Spot, type Topic } from './core';
import { HUB_CSS } from './css';

const keyOf = (page: Page) => (page === 'open-late' ? 'openLate' : page);
const WEEK = 6 * 24 * 3600_000; // a weekday alone still says which day

/** Each page's ground. Film posters and lit windows stand in the night (`dark`). */
const GROUND: Record<Page, string> = {
  all: categoryColors.violet.soft,
  today: categoryColors.orange.soft,
  weekend: brandSurface.flamingo,
  free: categoryColors.green.soft,
  concerts: categoryColors.blue.soft,
  parties: brandSurface.flamingo,
  markets: categoryColors.yellow.soft,
  cinema: categoryColors.violet.soft,
  'open-late': categoryColors.violet.soft,
};
/** The picture's height on the fold; the text stands in the middle of what is left (story/kit.web.tsx `Hero`). */
const PIC: Record<Exclude<Picture, null>, string> = { posters: 'min(314px, 38svh)', films: 'min(260px, 43vw)', windows: 'calc(3 * min(104px, 12svh) + 40px)', line: '220px' };

const tonight = (at: number, now: number) => nightKey(at) === nightKey(now);
/** "19:30" today, "Sa., 19:00" this week, "Sa., 24.1., 19:00" after that. */
const whenOf = (at: number, now: number) => (tonight(at, now) ? formatTime(at) : formatShort(at, now));
const placeOf = (e: Item) => [e.place, e.town].filter(Boolean).join(', ');
const minutesTo = (at: number, now: number) => Math.ceil((at - now) / 60_000);

/** The answer to the headline in one or two sentences: what is on, or honestly nothing and the best way on. */
function say(hub: Hub, now: number) {
  const k = (key: string, v?: object) => t(`hub.say.${key}`, v);
  const page = keyOf(hub.page);
  if (hub.page === 'open-late') {
    const open = openNow(hub.spots, now);
    if (open.length) return k('late', { count: open.length, time: formatTime(now), name: open[0].name });
    const first = hub.spots.find((s) => s.opens !== null && s.opens > now);
    return [k('lateNone', { time: formatTime(now) }), first && k('lateFirst', { name: first.name, when: whenOf(first.opens!, now) })].filter(Boolean).join(' ');
  }
  const films = hub.cinema?.films.length ?? 0;
  if (hub.page === 'cinema' && films) {
    const { offset, cinemas, films: list } = hub.cinema!;
    const cheap = kinotagText(cinemas, offset, now);
    return [k('cinema', { count: films, day: k(offset ? 'tomorrow' : 'today') }), k('cinemaFrom', { time: formatTime(list[0].showings[0].startsAt) }), cheap && `${cheap}.`].filter(Boolean).join(' ');
  }
  if (hub.count) {
    const free = hub.page === 'free' || !hub.free ? '' : `, ${hub.free === hub.count ? k('allFree') : k('free', { count: hub.free })}`;
    const rain = hub.rain ? ` ${k(hub.page === 'today' ? 'rainToday' : 'rainSaturday')}` : '';
    return `${k('count', { count: hub.count })} ${k(`span.${page}`)}${free}.${rain}`;
  }
  // An empty list says something about us, not about the city: "quiet" only when we know of something else there.
  const none = k(hub.near.length || hub.next.length || hub.long.length ? `none.${page}` : 'empty');
  if (hub.near.length && !hub.isTown) return `${none} ${k('else', { title: hub.near[0].title, when: whenOf(hub.near[0].startsAt, now) })}`;
  if (hub.near.length) return `${none} ${k('near', { title: hub.near[0].title, place: hub.near[0].town ?? hub.region.name })}`;
  if (hub.next.length) return `${none} ${k('next', { title: hub.next[0].title, when: whenOf(hub.next[0].startsAt, now) })}`;
  if (films && !hub.cinema!.offset) return `${none} ${k('films', { count: films })}`;
  return hub.open ? `${none} ${k('open', { count: hub.open })}` : hub.spots.length || hub.long.length ? none : k('nothing');
}

/** The hero's picture for events: up to three posters, a day each (tonight's page: a time each). */
function Posters({ hub, ground, now }: { hub: Hub; ground: string; now: number }) {
  return (
    <div className="hub-pic">
      {postersOf(hub, CITY_TZ).map((e, i) => {
        const { soft, strong } = categoryColor(e.categories);
        const known = e.categories.find((c): c is Category => c in categoryIcons);
        const byTime = hub.page === 'today' && tonight(e.startsAt, now);
        return (
          // On its own colour's ground a poster would vanish: then it is paper.
          <Go key={e._id} href={`/e/${e._id}`} className="hub-po" style={vars({ '--a': soft === ground ? siteStory.paper : soft, '--b': strong, '--i': i })}>
            <span className="U">{byTime ? formatTime(e.startsAt) : e.startsAt - now < WEEK ? formatDay(e.startsAt).replace('.', '') : formatDayMonth(e.startsAt)}</span>
            <b>{e.title}</b>
            <small>{byTime ? e.place : formatTime(e.startsAt)}</small>
            <span className="ico">
              <Icon name={known ? categoryIcons[known] : 'calendar'} color={brandSurface.ink} />
            </span>
          </Go>
        );
      })}
    </div>
  );
}

// Where the lights are on: spread out, and all within the twelve windows a phone shows.
const LIT = [1, 6, 3, 8, 10, 5, 0, 11];
/** One window per open Place, the longest open first; it goes out when the Place closes, by the visitor's clock. */
function Windows({ spots, now }: { spots: readonly Spot[]; now: number }) {
  return (
    <div className="hub-pic hub-win">
      {Array.from({ length: 18 }, (_, i) => {
        const s = LIT.includes(i) ? spots[LIT.indexOf(i)] : undefined;
        if (!s) return <span key={i} className="hub-w" aria-hidden />;
        const soon = s.until! - now < HURRY;
        return (
          <Go key={i} href={`/p/${s._id}`} className={`hub-w ${soon ? 'soon' : 'on'}`} style={vars({ '--i': LIT.indexOf(i) })}>
            <b>{s.name}</b>
            <small>{soon ? t('hub.minutesShort', { count: minutesTo(s.until!, now) }) : t('hub.until', { time: formatTime(s.until!) })}</small>
          </Go>
        );
      })}
    </div>
  );
}

const Films = ({ cinema }: { cinema: NonNullable<Hub['cinema']> }) => (
  <div className="hub-pic">
    {cinema.films.slice(0, 5).map((f, i) => (
      <Go key={f._id} href={`/f/${f._id}`} className="hub-film" label={f.title} style={vars({ '--i': i })}>
        {f.poster ? <img src={f.poster} alt="" /> : <span>{f.title}</span>}
      </Go>
    ))}
  </div>
);

/** A quiet town: the line to where the evening is. */
function Line({ hub, now }: { hub: Hub; now: number }) {
  const [e] = hub.near;
  const stop = (x: Item) => t('hub.linePlace.next', { when: whenOf(x.startsAt, now), title: x.title });
  return (
    <div className="hub-pic hub-line">
      <div>
        <i />
        <span className="U">{hub.where.name}</span>
        <span>{hub.next.length ? stop(hub.next[0]) : t('hub.linePlace.quiet')}</span>
      </div>
      <Go href={`/e/${e._id}`} className="">
        <i />
        <span className="U">{e.town ?? hub.region.name}</span>
        <span>{stop(e)}</span>
      </Go>
    </div>
  );
}

function EventRow({ e, now, dated, age }: { e: Item; now: number; /** It stands under no day's heading, so it says its day. */ dated?: boolean; age: number | undefined }) {
  const deal = teaserFor(e.deal, age)?.firstTier;
  const when = e.longUntil !== null ? t('hub.runs', { date: formatDate(e.longUntil) }) : (formatRun(e) ?? (dated ? whenOf(e.startsAt, now) : formatTime(e.startsAt)));
  return (
    <Go href={`/e/${e._id}`} className="hub-row">
      <div className="th">
        <Media image={e.image} crop={e.crop} kind="event" seed={e._id} categories={e.categories} aspect={1} mark="button" />
      </div>
      <div className="hub-tx">
        <h3>{e.title}</h3>
        <p>{[when, placeOf(e), formatPrice(e, true)].filter(Boolean).join(' · ')}</p>
        {deal ? (
          <span className="hub-tag deal">
            <Icon name="group" size="inline" color={brandSurface.onBlue} />
            {[`${deal.minGroupSize}+: ${deal.perk}`, 'pill' in deal && deal.pill].filter(Boolean).join(' · ')}
          </span>
        ) : null}
        {e.ageMin != null ? <span className="hub-tag">{t('feed.age', { age: e.ageMin })}</span> : null}
      </div>
    </Go>
  );
}

function SpotRow({ s, now }: { s: Spot; now: number }) {
  const open = s.until !== null && s.until > now;
  const soon = open && s.until! - now < HURRY;
  const tag = soon ? t('hub.minutes', { count: minutesTo(s.until!, now) }) : open ? t('hub.until', { time: formatTime(s.until!) }) : s.opens !== null && s.opens > now ? t('hub.opens', { when: whenOf(s.opens, now) }) : null;
  return (
    <Go href={`/p/${s._id}`} className="hub-row">
      <div className="th">
        <Media image={s.image} crop={s.crop} kind="place" seed={s._id} categories={s.categories} aspect={1} mark="button" />
      </div>
      <div className="hub-tx">
        <h3>{s.name}</h3>
        <p>{[categoryWords(s.categories)[0], formatPriceLevel(s.priceLevel), s.town].filter(Boolean).join(' · ')}</p>
        {tag ? <span className={`hub-tag ${soon ? 'soon' : open ? 'on' : ''}`}>{tag}</span> : null}
      </div>
    </Go>
  );
}

/** A titled part of the list; without rows there is no title either. */
function Part({ title, note, link, children }: { title: string; note?: string; link?: { href: string; label: string }; children: ReactNode[] }) {
  if (!children.length) return null;
  return (
    <section>
      <h2>
        {title}
        {note ? <small>{note}</small> : null}
        {link ? (
          <Go href={link.href} className="">
            {link.label}
          </Go>
        ) : null}
      </h2>
      {children}
    </section>
  );
}

type Option = { id: string; kind: 'event' | 'place'; face: PlanFace };
const eventOption = (e: Item): Option => ({ id: e._id, kind: 'event', face: { title: e.title, image: e.image, categories: e.categories, crop: e.crop, deal: e.deal, startsAt: e.startsAt, placeName: e.place } });
const spotOption = (s: Spot): Option => ({ id: s._id, kind: 'place', face: { title: s.name, image: s.image, categories: s.categories, crop: s.crop } });

/** What mitda is, shown with three things of this very page. Launched, they really go into a vote; before, the waitlist. */
function Vote({ options }: { options: readonly Option[] }) {
  const router = useRouter();
  const go = () => {
    clearPlan();
    for (const o of options) togglePlan(o.id, o.kind, o.face);
    router.push('/plan');
  };
  return (
    <aside className="hub-vote">
      <h2>{t('hub.vote.title')}</h2>
      <p>{t('hub.vote.body')}</p>
      {/* A picture of a vote, not its result. */}
      <ul aria-hidden>
        {options.map((o, i) => (
          <li key={o.id} style={vars({ '--v': ['75%', '25%', '0%'][i] })}>
            <span>{o.face.title}</span>
            <span className="fc">{i === 0 ? ([0, 1, 2] as const).map((n) => <Friend key={n} n={n} />) : i === 1 ? <Friend n={3} /> : null}</span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn" onClick={launched ? go : () => jumpTo('join')}>
        {t(launched ? 'hub.vote.go' : 'site.wait.cta')}
      </button>
      <p className="f">{t(launched ? 'hub.vote.fine' : 'hub.vote.soon')}</p>
    </aside>
  );
}

/** The questions this page can answer right now; one without an answer is not asked. */
function answers(hub: Hub, now: number) {
  const names = (list: readonly { title: string }[]) => list.slice(0, 3).map((x) => x.title).join(', ');
  const lines = (list: readonly Item[]) => list.slice(0, 6).map((e) => `${e.title} (${[whenOf(e.startsAt, now), placeOf(e)].filter(Boolean).join(', ')})`).join(' · ');
  const span = hub.page === 'all' || hub.page === 'today' || hub.page === 'weekend' ? t(`hub.span.${hub.page}`) : null;
  const free = hub.events.filter((e) => e.isFree);
  const saturday = hub.page === 'today' ? [] : hub.events.filter((e) => ((w) => w.weekday === 6 && w.h >= 17)(wallClock(e.startsAt, CITY_TZ)));
  const films = hub.page === 'cinema' ? [] : (hub.cinema?.films ?? []);
  const late = hub.page === 'open-late' ? openNow(hub.spots, now)[0] : undefined;
  return [
    span && free.length ? { q: t('hub.faq.free.q', { span, where: hub.where.name }), a: names(free), d: lines(free) } : null,
    saturday.length ? { q: t('hub.faq.saturday.q'), a: names(saturday), d: lines(saturday) } : null,
    films.length ? { q: t('hub.faq.cinema.q'), a: names(films), d: t('hub.faq.list') } : null,
    late ? { q: t('hub.faq.late.q'), a: `${late.name}, ${t('hub.until', { time: formatTime(late.until!) })}`, d: t('hub.faq.list') } : null,
  ].filter((x) => x !== null);
}

const Links = ({ title, items }: { title: string; items: readonly { href: string; label: string }[] }) =>
  items.length ? (
    <div>
      <h2>{title}</h2>
      <div>
        {items.map((x) => (
          <Go key={x.href} href={x.href} className="">
            {x.label}
          </Go>
        ))}
      </div>
    </div>
  ) : null;

/** `/in/<where>` and `/in/<where>/<topic>`; `hub` null: no such address. */
export function HubPage({ hub }: { hub: Hub | null }) {
  return hub ? <Found key={`${hub.where.slug}/${hub.page}`} hub={hub} /> : <Lost kind="missing" />;
}

function Found({ hub }: { hub: Hub }) {
  const router = useRouter();
  const { age } = useAge();
  // The first render is the server's minute, so the browser's matches its HTML; then the clock runs.
  const clock = useNow();
  const now = useHydrated() ? Math.max(clock, hub.at) : hub.at;
  const [picture] = useState(() => pictureOf(hub));
  const key = keyOf(hub.page);
  const where = hub.where.name;
  const title = t(`hub.q.${key}`, { where });
  const dark = picture === 'windows' || picture === 'films' || hub.page === 'open-late';
  const ground = dark ? brandSurface.ink : hub.isTown ? categoryColors.blue.soft : GROUND[hub.page];

  const path = hubPath(hub.where.slug, hub.page);
  const home = { href: hubPath(hub.region.slug), label: hub.region.name };
  const here = hub.isTown ? where : hub.page === 'all' ? null : t(`hub.topic.${key}`);
  const topicLink = (x: Topic) => ({ href: hubPath(hub.region.slug, x), label: t(`hub.topic.${keyOf(x)}`) });
  const others = [...(here ? [home] : []), ...hub.topics.filter((x) => x !== hub.page).map(topicLink)];
  const towns = hub.towns.map((x) => ({ href: hubPath(x.slug), label: x.name }));

  const nights = new Map<string, Item[]>();
  for (const e of hub.events) nights.set(nightKey(e.startsAt), [...(nights.get(nightKey(e.startsAt)) ?? []), e]);
  const open = openNow(hub.spots, now);
  const shut = hub.spots.filter((s) => !open.includes(s));
  const { cinema } = hub;

  const options = [...[...hub.events, ...hub.next, ...hub.near].map(eventOption), ...[...open, ...shut].map(spotOption)].slice(0, 3);
  const vote = options.length === 3 ? <Vote options={options} /> : null;
  const faq = answers(hub, now);
  const rows = (list: readonly Item[], dated: boolean) => list.map((e) => <EventRow key={e._id} e={e} now={now} dated={dated} age={age} />);
  const spot = (s: Spot) => <SpotRow key={s._id} s={s} now={now} />;

  return (
    <SitePage
      top="canvas"
      foot={{ tone: 'paper', ground: brandSurface.flamingo }}
      overlay={launched ? <JoinBar top="st-opening" bottom="hub-end" text={t('hub.bar')} cta={t('hub.end.get')} onPress={() => router.push('/get' as Href)} /> : <JoinBar top="st-opening" bottom="join" />}>
      <Stack.Screen options={{ title }} />
      <JsonLd data={hubLd({ path, title, crumbs: [{ name: home.label, path: home.href }, ...(here ? [{ name: here, path }] : [])], events: [...hub.events, ...hub.next] })} />
      <Story>
        <Css css={HUB_CSS} />
        <Opening>
          <Hero own={ground} nav={dark ? 'ink' : 'paper'} pic={picture ? PIC[picture] : '0px'} className="hub">
            {here ? (
              <nav className="hub-crumb" aria-label={t('hub.links.crumbs')}>
                <Go href={home.href} className="">
                  {home.label}
                </Go>
                <Icon name="chevron" size="inline" color={dark ? brandSurface.flamingo : brandSurface.ink} />
                <span aria-current="page">{here}</span>
              </nav>
            ) : null}
            <h1>
              <Words text={title} />
            </h1>
            <p className="p late" style={vars({ '--d': '.3s' })}>
              {say(hub, now)}
            </p>
            {picture === 'posters' ? <Posters hub={hub} ground={ground} now={now} /> : picture === 'films' ? <Films cinema={cinema!} /> : picture === 'windows' ? <Windows spots={open} now={now} /> : picture === 'line' ? <Line hub={hub} now={now} /> : null}
          </Hero>
        </Opening>

        <section className="hub-body sheet canvas">
          {hub.isTown || hub.topics.length < 2 ? null : (
            <nav className="hub-near" aria-label={t('hub.links.topics', { where: hub.region.name })}>
              {hub.topics.map((x) => (
                <Go key={x} {...topicLink(x)} label={undefined} className="" current={x === hub.page}>
                  {topicLink(x).label}
                </Go>
              ))}
            </nav>
          )}
          <div className="hub-in">
            <div className={vote ? 'hub-cols' : 'hub-cols one'}>
              <div>
                {hub.page === 'cinema' && cinema ? (
                  <Part title={t(`kino.${cinema.offset ? 'tomorrow' : 'today'}`)} note={kinotagText(cinema.cinemas, cinema.offset, now)}>
                    {cinema.films.map((f) => (
                      <Go key={f._id} href={`/f/${f._id}`} className="hub-row">
                        <div className="th poster">
                          <FilmPoster film={f} width={72} />
                        </div>
                        <div className="hub-tx">
                          <h3>{f.title}</h3>
                          <p>{filmLine(f)}</p>
                          <p>{f.showings.map((s) => (s.ov ? `${formatTime(s.startsAt)} ${t('kino.ov')}` : formatTime(s.startsAt))).join(' · ')}</p>
                        </div>
                      </Go>
                    ))}
                  </Part>
                ) : null}

                {[...nights].map(([night, list]) => (
                  <Fragment key={night}>
                    <Part title={night === nightKey(now) ? t('kino.today') : formatDayLong(list[0].startsAt)}>{rows(list, false)}</Part>
                  </Fragment>
                ))}
                {hub.more > 0 ? <p className="hub-q">{t('hub.more', { count: hub.more })}</p> : null}
                <Part title={t(hub.isTown ? 'hub.h.nextHere' : 'hub.h.next')}>{rows(hub.next, true)}</Part>
                <Part title={t(hub.isTown ? 'hub.h.near' : 'hub.h.else')}>{rows(hub.near, true)}</Part>

                {hub.page !== 'cinema' && cinema ? (
                  <Part title={t('hub.h.cinema')} note={t(`hub.say.${cinema.offset ? 'tomorrow' : 'today'}`)} link={{ href: hubPath(hub.region.slug, 'cinema'), label: t('hub.allFilms') }}>
                    {[
                      <div key="shelf" className="hub-shelf">
                        {cinema.films.map((f) => (
                          <Go key={f._id} href={`/f/${f._id}`} className="">
                            <FilmPoster film={f} />
                            <b>{f.title}</b>
                            <span>{timeLine(f, now, cinema.offset).text}</span>
                          </Go>
                        ))}
                      </div>,
                    ]}
                  </Part>
                ) : null}
                {cinema ? <p className="hub-q">{t('hub.source')}</p> : null}

                <Part title={t('hub.h.long')}>{rows(hub.long, true)}</Part>
                {hub.page === 'open-late' ? (
                  <>
                    <Part title={t('hub.h.hurry')}>{open.filter((s) => s.until! - now < HURRY).reverse().map(spot)}</Part>
                    <Part title={t('hub.h.longer')}>{open.filter((s) => s.until! - now >= HURRY).map(spot)}</Part>
                    <Part title={t('hub.h.opening')}>{shut.map(spot)}</Part>
                  </>
                ) : (
                  <>
                    <Part title={t('hub.h.openPlaces')}>{open.map(spot)}</Part>
                    <Part title={t(hub.page === 'cinema' ? 'hub.h.cinemas' : 'hub.h.places')}>{shut.map(spot)}</Part>
                  </>
                )}
              </div>
              {vote}
            </div>

            {hub.count < FEW && hub.page !== 'open-late' && hub.page !== 'cinema' ? (
              <section className="hub-add">
                <div>
                  <h2>{t('hub.add.title')}</h2>
                  <p>{t('hub.add.body')}</p>
                </div>
                <span>
                  <Go href="/for-organizers" className="">
                    {t('hub.add.event')}
                  </Go>
                  <Go href="/for-places" className="">
                    {t('hub.add.place')}
                  </Go>
                </span>
              </section>
            ) : null}
          </div>
        </section>

        <section className="hub-gain sheet">
          <div className="hub-in">
            <h2>{t('hub.gain.title')}</h2>
            <ul>
              {(['deal', 'home', 'drop'] as const).map((k) => (
                <li key={k}>
                  <Icon name={k === 'deal' ? 'deal' : k === 'home' ? 'transit' : 'bell'} size="hero" color={brandSurface.plum} />
                  <b>{t(`hub.gain.${k}.t`)}</b>
                  {t(`hub.gain.${k}.d`)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {faq.length || others.length || towns.length ? (
          <section className="qs sheet canvas">
            {faq.length ? (
              <Band>
                <Pitch>{t('hub.faq.title')}</Pitch>
                <Faq rows={faq} />
              </Band>
            ) : null}
            <div className="hub-in">
              <div className={others.length && towns.length ? 'hub-more' : 'hub-more solo'}>
                <Links title={t('hub.links.topics', { where: hub.region.name })} items={others} />
                <Links title={t('hub.links.towns')} items={towns} />
              </div>
            </div>
          </section>
        ) : null}

        <Ending className="hi flam">
          <h2>{t(`hub.end.${key}.title`)}</h2>
          <p className="p">{t(`hub.end.${key}.body`)}</p>
          <div className="act">
            <OnSoft.Provider value>
              {launched ? (
                <div id="hub-end" className="hub-get">
                  <Button label={t('hub.end.get')} accessibilityRole="link" href={'/get' as Href} style={{ minHeight: control.lg, alignSelf: 'center' }} />
                  <span className="fine">{t('hub.end.stores')}</span>
                </div>
              ) : (
                <Waitlist center id="join" />
              )}
            </OnSoft.Provider>
          </div>
        </Ending>
      </Story>
    </SitePage>
  );
}
