// The Place's own link on /for-places (docs/tech/PLACE_LINK.md): the address made of the name the visitor typed, and the
// page behind it in the Place's colour. The colour changes by itself, and the whole section wears it.
import { useEffect, useRef, useState } from 'react';

import { suggestHandle } from '@convex/lib/placePage';
import { Icon } from '@/components/icon';
import { SocialMark } from '@/components/social-links';
import { brandSurface, categoryColors, siteStory } from '@/constants/theme';
import { t } from '@/i18n';

import { calm } from '../motion';
import { vars } from './art';
import { Phone } from './kit.web';

const k = (key: string) => t(`partners.places.link.${key}`);
const COLOURS = (['yellow', 'violet', 'green', 'pink', 'blue', 'orange'] as const).map((c) => categoryColors[c].soft);
const ROWS = [
  { key: 'menu', icon: 'catFood' },
  { key: 'booking', icon: 'calendar' },
  { key: 'way', icon: 'directions' },
] as const;

/** `place`: the typed name, or "Ihr Place". */
export function PlaceLinkBand({ place }: { place: string }) {
  const box = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting && !calm()), { threshold: 0.35 });
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!seen) return;
    const id = setInterval(() => setN((i) => (i + 1) % COLOURS.length), siteStory.turn);
    return () => clearInterval(id);
  }, [seen]);
  const handle = suggestHandle(place) || suggestHandle(t('partners.places.yours'));

  return (
    <section ref={box} className="bio cue sheet" style={vars({ '--own': COLOURS[n] })}>
      <div>
        <h2 className="lines">{k('title')}</h2>
        <p className="p">{k('body')}</p>
        <div className="addr">
          <Icon name="link" size="button" color={brandSurface.ink} />
          <span>
            mitda.de/<b>@{handle}</b>
          </span>
        </div>
        <p className="fine">{k('fine')}</p>
      </div>
      <div className="holds" aria-hidden="true">
        <Phone>
          <div className="own">
            <i className="U">{place[0].toUpperCase()}</i>
            <b className="U">{place}</b>
            <span>{t('partners.open')}</span>
            <div className="soc">
              {['https://instagram.com/x', 'https://tiktok.com/@x'].map((url) => (
                <SocialMark key={url} url={url} color={brandSurface.ink} size="button" />
              ))}
            </div>
            <em>{t('social.crew.follow')}</em>
          </div>
          <div className="top">
            <small>{k('when')}</small>
            <b className="U">{k('event')}</b>
          </div>
          <div className="tiers">
            <div>
              <b className="U">4+</b>
              {t('partners.places.mock.tier4')}
            </div>
          </div>
          {ROWS.map((r) => (
            <div key={r.key} className="row">
              <Icon name={r.icon} size="body" color={brandSurface.ink} />
              <span>{k(r.key)}</span>
              <Icon name="chevron" size="inline" color={brandSurface.ink} />
            </div>
          ))}
        </Phone>
      </div>
    </section>
  );
}
