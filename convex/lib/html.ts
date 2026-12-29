// Scanning a stranger's HTML (mails, fetched pages) in linear time, and its entities. A regex like /<style\b[\s\S]*?<\/style>/ or
// /<[^>]*>/ rescans to the end from every opener that never closes: seconds on a crafted page. Pure, no imports.

// Named entities German pages still use; numeric ones are decoded as they are. A name added here changes what every
// source's page reads as (its hash), so each would be read by the model once more.
const ENTITIES: Record<string, string> = {
  ...{ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', euro: '€' },
  ...{ auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', eacute: 'é', egrave: 'è' },
};
export const decodeEntities = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, e: string) => {
    if (e === 'shy') return '';
    if (e[0] !== '#') return ENTITIES[e] ?? ENTITIES[e.toLowerCase()] ?? all;
    const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : all;
  });

/** `fn` applied to `html` up to its last '>', the rest kept as it is: no tag ends past it, so no tag regex can match there. */
export function upToLastTag(html: string, fn: (head: string) => string) {
  const end = html.lastIndexOf('>') + 1;
  return fn(html.slice(0, end)) + html.slice(end);
}

/**
 * The elements of `html` whose opening tag `open` matches (the whole tag, the element's name in group 1), each from its
 * opening tag to the first `</name>` after it (any case, spaces before the `>`). `want`: which opening tags count. An
 * element that never closes is left out, and so is everything inside a counted one.
 */
export function* elements(html: string, open: RegExp, want: (tag: string) => boolean = () => true) {
  const head = html.slice(0, html.lastIndexOf('>') + 1); // every tag and every closer ends at a '>'
  const re = new RegExp(open.source, open.flags.includes('g') ? open.flags : open.flags + 'g');
  const closers = new Map<string, RegExp | null>(); // null: that name never closes again
  for (let m; (m = re.exec(head)); ) {
    const name = m[1].toLowerCase();
    if (closers.get(name) === null || !want(m[0])) continue;
    const close = closers.get(name) ?? new RegExp(`</${name}\\s*>`, 'gi');
    close.lastIndex = re.lastIndex;
    const c = close.exec(head);
    closers.set(name, c ? close : null);
    if (!c) continue;
    yield { at: m.index, end: close.lastIndex, tag: m[0], inner: head.slice(re.lastIndex, c.index) };
    re.lastIndex = close.lastIndex;
  }
}

/** `html` with every element `open` matches (see `elements`) replaced by `by(tag, inner)`. */
export function replaceElements(html: string, open: RegExp, by: (tag: string, inner: string) => string) {
  let out = '';
  let at = 0;
  for (const e of elements(html, open)) {
    out += html.slice(at, e.at) + by(e.tag, e.inner);
    at = e.end;
  }
  return out + html.slice(at);
}

/** `html` with every `<!-- … -->` replaced by `by`; one that never closes stays. */
export function replaceComments(html: string, by: string) {
  let out = '';
  let at = 0;
  for (let start = html.indexOf('<!--'); start >= 0; start = html.indexOf('<!--', at)) {
    const end = html.indexOf('-->', start + 4);
    if (end < 0) break;
    out += html.slice(at, start) + by;
    at = end + 3;
  }
  return out + html.slice(at);
}
