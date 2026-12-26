// "Meintest du lena@gmail.com?": a mistyped domain of a big mailbox provider (src/components/mail-typo.tsx). Pure, tested.
const KNOWN = [
  'gmail.com', 'googlemail.com', 'icloud.com', 'me.com', 'outlook.com', 'outlook.de', 'hotmail.com', 'hotmail.de', 'live.de', 'live.com', 'yahoo.com', 'yahoo.de', 'proton.me', 'protonmail.com',
  'gmx.de', 'gmx.net', 'gmx.at', 'gmx.ch', 'web.de', 't-online.de', 'freenet.de', 'mail.de', 'mail.com', 'mailbox.org', 'posteo.de', 'arcor.de', 'aol.com', 'mail.ru', 'email.de', 'email.com', 'ymail.com', 'gmx.com', 'gmx.eu', 'vodafone.de',
];
const SHORT = 5; // "web", "gmx": one letter off is as likely somebody's own domain

/** One letter too many, too few or wrong, or two swapped. */
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

/** The address as it was probably meant; undefined for one that looks right, is not finished, or belongs to a domain we don't know. */
export function mailTypo(address: string): string | undefined {
  const [, name, domain] = /^([^@\s]+)@([^@\s]+)$/.exec(address.trim().toLowerCase()) ?? [];
  if (!domain || KNOWN.includes(domain)) return undefined;
  const meant = KNOWN.find((k) => {
    const cut = k.indexOf('.');
    const [label, end] = [k.slice(0, cut), k.slice(cut)];
    if (domain === label || domain === label + end.slice(1)) return true; // "gmail", "gmailcom"
    if (domain.startsWith(`${label}.`)) return near(domain.slice(cut), end) && !/^\.[a-z]{2}$/.test(domain.slice(cut)) ; // "gmail.con", not "yahoo.fr"
    return label.length >= SHORT && near(domain, k);
  });
  return meant && `${name}@${meant}`;
}
