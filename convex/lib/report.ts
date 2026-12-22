// "Stimmt was nicht?" (docs/tech/LEGAL.md#reports): pure rules, shared by server and client.
import { ConvexError } from 'convex/values';

import { isEmail } from './loginCode.ts';
import type { Mail } from './mail.ts';

/** 'gathering': an invitation (docs/tech/INVITATIONS.md), sent with its share token; it is a person's own words. */
export type ReportKind = 'event' | 'place' | 'gathering';

/** 'illegal' is the DSA Art. 16 notice: it needs a written reason, and may carry a name and an email (Art. 16(2)(c)). */
export const REASONS = ['cancelled', 'time', 'address', 'hours', 'price', 'awareness', 'illegal'] as const;
/** An invitation's reasons: what a host wrote is theirs to fix, so none of the "is it right" ones. */
export const GATHER_REASONS = ['spam', 'offensive', 'unsafe', 'illegal'] as const;
export type Reason = (typeof REASONS)[number] | (typeof GATHER_REASONS)[number] | 'noHours' | 'notHeld';
/** Not in the form: sent by itself when a guest looks up a place without hours in the maps app (src/components/hours.tsx). */
export const NO_HOURS = 'noHours';
/** Not in the form either: "Fand nicht statt" on the "Wie war's?" card, about last night's event or place (docs/tech/VISITS.md). */
export const NOT_HELD = 'notHeld';
const ONLY: Partial<Record<Reason, ReportKind>> = { cancelled: 'event', time: 'event', hours: 'place', noHours: 'place' };

/** "Melden" on a round, about one person in it (docs/tech/SOCIAL.md). Keys: t('report.round.<key>'). */
export const ROUND_REASONS = ['harass', 'fake', 'age', 'unsafe', 'other'] as const;
/** What builds from before round reports had reasons send (rounds.report without `reason`). */
export const ROUND_REASON_DEFAULT = 'other';

export const NOTE_MAX = 500;
export const EMAIL_MAX = 254;
export const NAME_MAX = 80;
export { isEmail };

export const reasonsFor = (kind: ReportKind): readonly Reason[] => (kind === 'gathering' ? GATHER_REASONS : REASONS.filter((r) => !ONLY[r] || ONLY[r] === kind));
/** Venues see reports about their own items, but never a DSA notice. */
export const venueSees = (reason: string) => reason !== 'illegal';

/**
 * The cleaned note of a report and, for DSA notices only, who sent it: name, email, and whether the form carried the
 * good-faith statement (Art. 16(2)(d); builds from before it send none). Throws the form's error codes.
 * Name and email stay optional: the law excepts some offences from them, and a notice without them is still a notice.
 */
export function checkReport(input: { kind: ReportKind; reason: string; note?: string; email?: string; name?: string; goodFaith?: boolean }) {
  const auto = (input.reason === NO_HOURS && input.kind === 'place') || (input.reason === NOT_HELD && input.kind !== 'gathering');
  if (!auto && !(reasonsFor(input.kind) as readonly string[]).includes(input.reason)) throw new ConvexError('bad reason');
  const dsa = input.reason === 'illegal';
  const note = input.note?.trim() || undefined;
  if ((dsa && !note) || (note && note.length > NOTE_MAX)) throw new ConvexError('bad reason');
  const email = (dsa && input.email?.trim()) || undefined;
  if (email && !isEmail(email)) throw new ConvexError('bad email');
  const name = (dsa && input.name?.trim().slice(0, NAME_MAX)) || undefined;
  return { note, email, name, goodFaith: (dsa && input.goodFaith === true) || undefined };
}

/** What an admin decided about a DSA notice (Art. 16(5)), as the reporter is told. Keys: t('report.admin.outcome.<key>'). */
export const OUTCOMES = ['removed', 'changed', 'kept'] as const;
export type Outcome = (typeof OUTCOMES)[number];
export const REASON_MAX = 300;
const DECIDED: Record<Outcome, [de: string, en: string]> = {
  removed: ['Wir haben den Inhalt entfernt.', 'We removed the content.'],
  changed: ['Wir haben den Eintrag geändert.', 'We changed the entry.'],
  kept: [
    'Wir haben keinen Verstoß gegen das Recht oder unsere Nutzungsbedingungen festgestellt. Der Inhalt bleibt, wie er ist.',
    'We found no breach of the law or of our terms of use. The content stays as it is.',
  ],
};

/**
 * The decision mail to the reporter of a DSA notice: what we decided, why (optional), and how to object. `title`: the
 * reported item, undefined when it is gone. The admin's reason stays as written.
 */
export function decisionMail(title: string | undefined, outcome: Outcome, reason?: string, lang: 'de' | 'en' = 'de'): { subject: string; mail: Mail } {
  const en = lang === 'en';
  const about = title ? (en ? `“${title}”` : `„${title}“`) : en ? 'an entry that no longer exists' : 'einem Eintrag, den es nicht mehr gibt';
  const decided = DECIDED[outcome][en ? 1 : 0];
  return {
    subject: en ? 'Your report: our decision' : 'Deine Meldung: unsere Entscheidung',
    mail: {
      lang,
      preheader: en ? `About ${about}. ${decided}` : `Zu ${about}. ${decided}`,
      title: en ? 'Decided.' : 'Entschieden.',
      lines: [en ? 'We checked your report.' : 'Wir haben deine Meldung geprüft.'],
      facts: {
        title,
        rows: [
          ...(title ? [] : [en ? ['Entry', 'No longer exists'] : ['Eintrag', 'Gibt es nicht mehr']]),
          [en ? 'Our decision' : 'Unsere Entscheidung', decided],
          ...(reason ? [[en ? 'Reason' : 'Begründung', reason]] : []),
        ] as [string, string][],
      },
      after: en
        ? ['A person decided this; nothing ran automatically.', 'Don’t agree? Just reply to this mail and we’ll look at it again. The courts are always open to you.']
        : ['Ein Mensch hat das entschieden, nichts lief automatisch.', 'Nicht einverstanden? Antworte einfach auf diese Mail, dann schauen wir es uns noch einmal an. Der Weg zu den Gerichten steht dir immer offen.'],
      footer: en
        ? 'You get this mail because you reported content to us and gave this address. We have deleted it now.'
        : 'Du bekommst diese Mail, weil du uns einen Inhalt gemeldet und diese Adresse angegeben hast. Wir haben sie jetzt gelöscht.',
    },
  };
}
