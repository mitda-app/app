// "Why" on the site's pages (docs/tech/SITE.md "The partner pages"): the reasons in full, one card each. The cards pile up
// as the page scrolls and each keeps its title in sight, so at the end the whole argument stands there as a list. The
// small pictures the cards share are here too; a card's own stands in its page.
import type { ReactNode } from 'react';

import { BrandMark } from '@/components/brand-mark';
import { t } from '@/i18n';

import { vars } from './art';

/** `base`: the texts, with `title` and `lead` for the section and `title`, `body`, `fact` per card. */
export function Why({ base, cards }: { base: string; cards: readonly { key: string; ground: string; light?: string; art: ReactNode }[] }) {
  return (
    <section className="why sheet canvas">
      <div className="head">
        <h2 className="lines">{t(`${base}.title`)}</h2>
        <p className="p">{t(`${base}.lead`)}</p>
      </div>
      <div className="pile">
        {cards.map((c, i) => (
          <article key={c.key} className="cue" style={{ background: c.ground, color: c.light, ...vars({ '--i': i }) }}>
            <h3>{t(`${base}.${c.key}.title`)}</h3>
            <p>{t(`${base}.${c.key}.body`)}</p>
            <p className="fact">{t(`${base}.${c.key}.fact`)}</p>
            <div className="wart" aria-hidden="true">
              {c.art}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/** Words on pills. `no`: struck out as the card arrives. */
export const Chips = ({ words, no, big }: { words: readonly string[]; no?: readonly string[]; big?: boolean }) => (
  <div className={big ? 'chips big' : 'chips'}>
    {[...(no ?? []).map((w) => [w, true] as const), ...words.map((w) => [w, false] as const)].map(([w, off], i) => (
      <span key={w} className={off ? 'no' : undefined} style={vars({ '--i': i })}>
        {w}
      </span>
    ))}
  </div>
);

/** A notification on a phone's lock screen. */
export const Push = ({ from, text }: { from: string; text: string }) => (
  <div className="push">
    <i>
      <BrandMark kind="symbol" size={40} scheme="light" />
    </i>
    <span>
      <b>{from}</b>
      {text}
    </span>
  </div>
);

/** What a page says, line by line, with its value at the end. */
export const Rows = ({ rows }: { rows: readonly (readonly [string, string])[] }) => (
  <div className="rows">
    {rows.map(([label, value], i) => (
      <div key={label} style={vars({ '--i': i })}>
        {label}
        <b>{value}</b>
      </div>
    ))}
  </div>
);

/** What people say to each other, from both sides. */
export const Talk = ({ says }: { says: readonly string[] }) => (
  <div className="talk">
    {says.map((w, i) => (
      <span key={w} style={vars({ '--i': i })}>
        {w}
      </span>
    ))}
  </div>
);
