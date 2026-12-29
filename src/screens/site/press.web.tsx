import { useRef, useState, type ReactNode } from 'react';

import { OPERATOR } from '@convex/lib/profiles';
import { Icon } from '@/components/icon';
import { brandSurface, categoryColors } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { launched } from '@/utils/app-links';

import { BrandGuide } from './brand-guide.web';
import { PRESS_FACTS, PRESS_TEXTS } from './keys';
import { Css } from './motion';
import { PRESS_CSS } from './press-css';
import { CONTACT, SitePage } from './shell';
import { vars } from './story/art';
import { glide, Hero, Story, uri, Words } from './story/kit.web';
import { Ending } from './story/mark.web';

const k = (key: string, v?: object) => t(`site.press.${key}`, v);
const PARTS = ['texts', 'facts', 'logos', 'screens'] as const;
/** Only pictures we may give away: the feed's capture shows a Place's own photo, so it is not among them. */
const SCREENS = [
  { key: 'map', file: require('@/assets/images/site-hero-map.jpg') },
  { key: 'event', file: require('@/assets/images/site-hero-event.jpg') },
] as const;

/** What the hero shows of each part: the real thing. */
const IN_IT: Record<(typeof PARTS)[number], () => ReactNode> = {
  texts: () => <q>{k('texts.short.text')}</q>,
  facts: () => (
    <>
      <em>{k('deck.zero')}</em>
      {k('deck.zeroLine')}
    </>
  ),
  logos: () => <img src="/press-kit/mitda-wordmark-dark.svg" alt="" />,
  screens: () => <img src={uri(SCREENS[0].file)} alt="" />,
};

/** Copies a text and says so on the button, where the eye already is. */
function Copy({ text, name }: { text: string; name: string }) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return; // refused by the browser: the text is there to be selected
    }
    setDone(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(false), 2000);
  };
  return (
    <button type="button" className={done ? 'copy done' : 'copy'} aria-label={`${k('texts.copy')}: ${name}`} onClick={copy}>
      <span aria-hidden={done}>
        <Icon name="copy" size="body" color={brandSurface.onBlue} />
        {k('texts.copy')}
      </span>
      <span aria-hidden={!done}>
        <Icon name="check" size="body" color={brandSurface.onBlue} />
        <span role="status">{done ? k('texts.copied') : ''}</span>
      </span>
    </button>
  );
}

/**
 * /press (docs/tech/SITE.md "Press"): what an editor on a deadline needs, each reachable from the first screen: texts to
 * take over, facts, logos, pictures, and an address. Plain on purpose. The app's is press.tsx.
 */
export function Press() {
  const root = useRef<HTMLDivElement>(null);
  return (
    <SitePage curtain foot={{ tone: 'ink' }}>
      <Story>
        <Css css={PRESS_CSS} />
        <Hero own={brandSurface.flamingo} pic="var(--deck)">
          <h1>
            <Words text={k('title')} />
          </h1>
          <p className="p late" style={vars({ '--d': '.45s' })}>
            {k('lead')}
          </p>
          <div ref={root} className="deck">
            {PARTS.map((p, i) => (
              <button key={p} type="button" className={p} style={vars({ '--i': i })} onClick={() => glide(root.current, `.kit-${p}`)}>
                <b>
                  {k(`jump.${p}`)}
                  <Icon name="moveDown" size="body" color={p === 'logos' ? brandSurface.flamingo : brandSurface.ink} />
                </b>
                {/* What lies in it, as it is further down. The label says it to a screen reader. */}
                <span aria-hidden="true">{IN_IT[p]()}</span>
              </button>
            ))}
          </div>
        </Hero>

        <section className="kit kit-texts sheet canvas">
          <header>
            <h2>{k('texts.title')}</h2>
            <p className="p">{k('texts.lead')}</p>
          </header>
          {PRESS_TEXTS.map((x) => {
            const text = k(`texts.${x}.text`, { firm: OPERATOR.name });
            const name = k(`texts.${x}.name`);
            return (
              <article key={x}>
                <div>
                  <h3>{name}</h3>
                  <small>{k('texts.count', { count: text.length })}</small>
                </div>
                <p lang={i18n.locale}>{text}</p>
                <Copy text={text} name={name} />
              </article>
            );
          })}
        </section>

        <section className="kit kit-facts sheet" style={{ background: categoryColors.green.soft }}>
          <h2>{k('facts.title')}</h2>
          <dl>
            {PRESS_FACTS.map((f) => (
              <div key={f}>
                <dt>{k(`facts.${f}.q`)}</dt>
                <dd>{k(f === 'stage' ? `facts.stage.${launched ? 'out' : 'soon'}` : `facts.${f}.a`)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <BrandGuide />

        <section className="kit kit-screens sheet" style={{ background: categoryColors.violet.soft }}>
          <header>
            <h2>{k('screens.title')}</h2>
            <p className="p">{k('screens.lead')}</p>
          </header>
          <ul>
            {SCREENS.map((s) => (
              <li key={s.key}>
                <img src={uri(s.file)} width={1179} height={2556} alt="" loading="lazy" />
                <b>{k(`screens.${s.key}`)}</b>
                <span>
                  <a href={uri(s.file)} download={`mitda-${s.key}.jpg`} aria-label={`${k('screens.get')}: ${k(`screens.${s.key}`)}`}>
                    JPG
                  </a>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <Ending className="dark" scheme="dark">
          <h2 className="lines">{k('end.title')}</h2>
          <p className="p lines">{k('end.body')}</p>
          <a className="btn" href={`mailto:${CONTACT}`}>
            {CONTACT}
          </a>
        </Ending>
      </Story>
    </SitePage>
  );
}
