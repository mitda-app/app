// Injected before the app loads: a fake sync server with made-up answers.
(() => {
  const now = Date.now(), H = 3600e3, D = 24 * H, M = 60e3;
  const mid = new Date(); mid.setHours(0, 0, 0, 0);
  const day0 = mid.getTime();
  const pic = (s) => `https://picsum.photos/seed/${s}/300`;
  const cities = [{ _id: 'c1', slug: 'chemnitz', name: 'Chemnitz', lat: 50.83, lng: 12.92, timezone: 'Europe/Berlin' }];
  const base = { image: null, noImage: false, credit: null, crop: null };
  const names = ['Weltecho', 'Atomino', 'Kaffeesatz', 'Aaltra', 'Lokomov', 'Subbotnik', 'Nikola Tesla', 'Balboa Bar', 'Emmas Onkel', 'Fuchsbau', 'Inspire', 'Transit'];
  const cats = ['bar', 'club', 'cafe', 'pub', 'culture', 'beergarden', 'music', 'restaurant', 'games', 'party', 'theater', 'festival'];
  const venue = (i) => ({ _id: `o${i}`, name: names[i], status: 'active', trust: i < 3 ? 'new' : i < 8 ? 'trusted' : 'partner', approvedCount: i, trustAfter: 3, stage: i < 1 ? 'hidden' : i < 3 ? 'live' : i < 5 ? 'profile' : i < 7 ? 'first' : 'live', stageAt: now - i * D, stuckDays: 12 - i, waitingOn: null, image: i % 3 === 2 ? null : pic('v' + i), journey: { accepted: true, profile: i > 4, visible: i > 0, event: i > 6, deal: i > 7, trusted: i > 2 }, places: [{ _id: `p${i}`, name: names[i], address: 'Brückenstraße ' + (i + 1), status: i === 0 ? 'hidden' : 'published', pendingChange: null, gaps: i > 2 && i < 5 ? ['hours'] : [] }], waiting: i === 1 ? 2 : 0, review: i === 1 ? [{ kind: 'event', id: 'e1', title: 'Kneipenquiz' }, { kind: 'deal', id: 'd1', title: 'Glühwein für zwei' }] : [], unread: i === 2 ? 1 : 0 });
  const titles = ['Kneipenquiz', 'Weihnachtsjazz', 'Plattenbörse', 'Swing Nacht', 'Bass im Bunker', 'Brunch mit Musik', 'Lesung: Neue Texte', 'Poetry Slam', 'Open Mic', 'Improtheater', 'Spieleabend', 'Karaoke'];
  const ev = (d, i) => ({ _id: `ev${d}_${i}`, title: titles[(d * 3 + i) % 12], startsAt: day0 + d * D + (17 + (i % 6)) * H + (i % 2) * 30 * M, categories: [cats[(d + i) % 12]], image: (d + i) % 3 ? pic(`e${d}${i}`) : null, status: 'published', review: i === 0 && d % 3 === 1 ? 'pending' : null, source: i % 3 === 2 ? 'Stadtmagazin' : null, suggestion: i === 4, placeName: names[(d + i) % 12], organizerId: null, missing: i === 1 ? ['picture'] : [] });
  const counts = [9, 2, 11, 7, 5, 1, 8];
  const week = (a) => { const s = new Date(a.from); s.setHours(0, 0, 0, 0); return { timezone: 'Europe/Berlin', days: counts.map((c, i) => { const from = s.getTime() + i * D; const off = Math.round((from - day0) / D); return { date: new Date(from + 12 * H).toISOString().slice(0, 10), from, count: c, thin: c < 3, events: Array.from({ length: c }, (_, k) => ev(off, k)) }; }) }; };
  const entry = (i, over, card) => ({ key: `${over.lane}:${i}`, urgency: 100 - i, waitingSince: now - i * 7 * H - H, due: null, venue: { id: 'o1', name: 'Atomino', trust: 'trusted' }, claim: null, id: 'x' + i, ...over, card: { _id: 'x' + i, ...base, ...card } });
  const evCard = (i, over) => ({ cityId: 'c1', title: titles[i], startsAt: day0 + (i + 1) * D + 20 * H, endsAt: null, categories: [cats[i]], setting: 'indoor', image: i % 2 ? pic('q' + i) : null, isFree: false, priceMin: 500, priceMax: 500, ageMin: null, ageMax: null, ticketUrl: null, description: null, source: 'organizer', sourceUrl: null, status: 'draft', publishAt: null, tickets: null, review: 'pending', reviewNote: null, seriesId: null, placeId: 'p1', placeName: names[i], organizerId: 'o1', organizerName: 'Atomino', dates: [{ _id: 'x' + i, startsAt: now }], look: null, gate: null, ...over });
  const req = (i) => ({ _creationTime: now - 2 * D, kind: 'join', noPlace: false, userId: null, userName: null, email: 'a@example.org', placeId: null, placeName: null, lat: 50.8, lng: 12.9, located: true, venueName: names[i], address: 'Annaberger Str. 24', contactName: 'Jonas', contact: 'a@example.org', message: null, category: 'bar', nudgedAt: null, gaps: [], match: null });
  const entries = [
    entry(7, { lane: 'request', kind: 'join', title: 'Weltecho', venue: null }, req(0)),
    entry(6, { lane: 'request', kind: 'join', title: 'Haus Einsiedel', venue: null }, req(4)),
    ...[0, 1, 2, 3, 4].map((i) => entry(i, { lane: 'review', kind: 'event', title: titles[i] }, evCard(i))),
    ...[5, 6, 7, 8].map((i) => entry(i, { lane: 'review', kind: 'event', title: titles[i], venue: null }, evCard(i, { source: 'Stadtmagazin' }))),
  ];
  const src = (i, over) => ({ _id: 's' + i, _creationTime: now, cityId: 'c1', name: ['Theater am Fluss', 'Kulturhaus Nord', 'Klangkeller', 'Stadtmagazin', 'CineStar', 'OpenStreetMap', 'Hofcafé', 'Uni-Kalender', 'Sommerkino'][i], kind: i === 5 ? 'osm' : 'web', url: 'https://www.beispiel.de/kalender', active: i !== 8, auto: i > 2, fails: 0, error: null, errorDetail: null, later: 0, dropped: 0, okAt: now - 20 * M, checkedAt: now - 20 * M, count: [0, 6, 14, 112, 64, 418, 3, 22, 0][i], stats: i > 0 && i < 8 && i !== 5 ? { live: 50, fixed: i, fields: {}, misread: 0, discarded: 0, since: now - 30 * D } : null, work: null, repaired: i === 2 ? { at: now - 3 * D, was: 'https://klangkeller.de/programm', now: 'https://klangkeller.de/kalender', by: 'Lena' } : null, repair: i === 1 ? { url: 'x' } : null, image: [0, 2, 4, 6].includes(i) ? pic('s' + i) : null, placeId: [0, 2, 4, 6].includes(i) ? 'p' + i : null, categories: [], ...over });
  const jobNames = ['Wetter holen', 'Quellen lesen', 'Funde einschätzen', 'Geplante Schalter umlegen', '„Beliebt“ berechnen', 'Texte und Bilder prüfen', 'Zahlen des Tages sichern', 'Fußwege berechnen', 'Alte Runden löschen', 'Termine der Serien anlegen'];
  const days = Array.from({ length: 30 }, (_, i) => ({ day: new Date(now - (29 - i) * D).toISOString().slice(0, 10), active: [120, 131, 128, 160, 240, 262, 150][i % 7] + i * 3, fresh: 10 + (i % 7) * 4, account: 60 }));
  const span = (k, ks) => ks.map((x, i) => ({ [k]: x, week: 40 - i * 3, month: 160 - i * 12 }));
  const out = (i) => ({ placeId: 'p' + i, name: names[i], image: i % 3 ? pic('o' + i) : null, category: cats[i], stage: ['open', 'asked', 'yes', 'account', 'no'][i % 5], due: i === 1 || i === 6, anchor: i < 2, events: 9 - i, channel: 'post', askedAt: now - i * D, openedAt: null, answeredAt: now - D, signer: null, address: 'Brückenstraße ' + i });
  const flagRow = (key, spec, rule, n) => ({ key, spec, rule, updatedAt: rule ? now - n * D : null, updatedBy: 'Felix', schedules: key === 'googleSheet' ? [{ id: 'sch1', at: now + 5 * D, rule: null }] : [], log: rule ? [{ id: 'l1', at: now - n * D, action: 'flag.set', by: 'Felix', detail: null }] : [] });
  const Q = {
    'users:me': { _id: 'u1', name: 'Felix', email: 'admin@example.org', isAdmin: true, setupDoneAt: now - 90 * D, citySlug: 'chemnitz', interests: ['bar'], birth: { year: 1998, month: 4 }, terms: { version: '2099-01-01', at: now } },
    'auth:isAuthenticated': true, 'devices:blocked': false, 'compat:check': { min: 0 },
    'cities:list': cities,
    'manage:myOrganizers': { isAdmin: true, organizers: [] },
    'digest:today': { lanes: { requests: 2, review: 9, placeChanges: 0, awareness: 0, messages: 2, reports: 0, mail: 0, repairs: 1, guesses: 0, flags: 0 }, total: 14, stuck: [], thin: [], line: '' },
    'finds:sources': Array.from({ length: 9 }, (_, i) => src(i, i === 0 ? { fails: 3, error: 'http 403', count: 0, checkedAt: now - 3 * D } : {})),
    'finds:autoLog': [0, 1, 2, 3].map((i) => ({ _id: 'al' + i, at: now - i * H, sourceName: 'Stadtmagazin', what: i ? 'new' : 'price,time', event: { _id: 'ev0_' + i, title: titles[i] } })),
    'finds:queue': [], 'finds:foundPlaces': { total: 0, places: [] }, 'judge:unsorted': [], 'repair:open': [], 'inbox:claims': [],
    'jobs:list': jobNames.map((label, i) => ({ name: 'j' + i, label, okAt: now - (i ? i * 20 * M : 4 * H), error: i ? null : 'Error: fetch failed 503', broken: i === 0 })),
    'ai:overview': { on: true, cap: 5000000, today: 840000, month: 14200000, tasks: [] },
    'outreach:list': { places: names.map((_, i) => out(i)), today: ['p0', 'p1', 'p6', 'p5'], counts: { open: 3, asked: 3, yes: 2, account: 2, no: 2 } },
    'inbox:list': { entries, counts: { report: 0, request: 2, review: 9, look: 0, mail: 0, message: 2 }, clear: false },
    'threads:adminList': [0, 1, 2].map((i) => ({ _id: 't' + i, name: ['Kaffeesatz', 'Haus Einsiedel', 'Atomino'][i], image: i ? null : pic('t'), organizerId: i === 1 ? null : 'o' + i, requestId: null, email: i === 1 ? 'x@example.org' : undefined, adminUnread: i < 2 ? 1 : 0, lastAt: now - (i + 1) * 3 * H, last: { author: 'Mia', text: 'Können wir das Bild tauschen?', via: 'app', files: 0 } })),
    'program:week': week,
    'pulse:adminStats': { installs: 3870, online: 14, truncated: false, days, weeks: [0, 1, 2, 3, 4].map((i) => ({ from: new Date(now - (35 - i * 7) * D).toISOString().slice(0, 10), fresh: 90 + i * 10, active: 900 + i * 76, planners: 200 + i * 9, back1: 40, back7: 30, back28: 20 })), months: [{ active: 3410 }, { active: 3870 }], platforms: { ios: 2100, android: 1300, web: 470 }, versions: [{ version: '1.102.0', count: 240 }], cities: [], shares: [], funnel: [], actions: [], uses: [], asks: [], first: { shown: 0, picked: 0 } },
    'drop:adminList': [{ _id: 'dr1', title: 'Schnee drauf, Bass drunter', status: 'scheduled', publishAt: now + 1.1 * D, itemCount: 4 }, { _id: 'dr2', title: 'Glühwein und Bass', status: 'published', publishAt: now - 6 * D, itemCount: 5 }, { _id: 'dr3', title: 'Nikolaus kann tanzen', status: 'published', publishAt: now - 13 * D, itemCount: 5 }],
    'announcements:adminList': [{ _id: 'an1', title: 'Update ist da', art: 'smiling', audience: 'guests', status: 'published', startsAt: now - D, endsAt: now + 3 * D, push: false, pushedAt: null }, { _id: 'an2', title: 'Silvester wird groß', art: 'cheering', audience: 'guests', status: 'draft', startsAt: now + 4 * D, endsAt: now + 7 * D, push: false, pushedAt: null }],
    'flags:list': { flags: [flagRow('dealClaims', { kind: 'kill', default: true, owner: 'felix', expires: 'never', about: 'Deals einlösen, überhaupt' }, null, 0), flagRow('googleSheet', { kind: 'release', default: false, owner: 'felix', expires: '2027-01-04', about: 'Google-Anmeldung auf Android im Konten-Fenster des Systems' }, { state: 'targeted', value: true, audience: { admins: true }, percent: 100 }, 4), flagRow('searchMisses', { kind: 'release', default: false, owner: 'felix', expires: '2027-06-01', about: 'Suchen ohne Treffer zählen' }, null, 0)], unknown: [] },
    'flags:audienceOptions': { cities: [{ slug: 'chemnitz', name: 'Chemnitz' }], versions: [] },
    'flags:mine': {}, 'flags:rules': {},
    'legal:adminList': [{ doc: 'partners', version: new Date(now + 10 * D).toISOString().slice(0, 10), draft: false, waiting: 3, open: 1 }, { doc: 'terms', version: '2026-11-25', draft: true, waiting: 0, open: 0 }, { doc: 'privacy', version: '2026-12-01', draft: false, waiting: 0, open: 0 }, { doc: 'imprint', version: '2026-11-25', draft: false, waiting: 0, open: 0 }],
    'links:adminList': [0, 1, 2, 3].map((i) => ({ _id: 'li' + i, title: ['Neue Bar am Brühl', 'So war das Lichterfest', 'Zehn Tipps für den Winter', 'Quiz im Atomino'][i], platform: i % 2 ? 'instagram' : 'web', url: 'https://example.org', image: i % 3 ? null : pic('l' + i), imageHidden: false, inFeed: i < 2, pending: false, site: 'Stadtmagazin', author: null, about: i > 1 ? { name: names[i] } : null, publishedAt: now })),
    'links:forEditor': { asAdmin: true, links: [] },
    'replies:list': [{ _id: 'r1', kind: 'return', title: 'Bild fehlt', body: 'Schick uns bitte noch ein Bild von {venue}, dann geht’s live.' }, { _id: 'r2', kind: 'message', title: 'Willkommen', body: 'Schön, dass ihr dabei seid!' }],
    'adminSearch:misses': [['karaoke', 4, 9], ['schlittschuh', 6, 6], ['silvester uni', 5, 5], ['flohmarkt', 0, 4]].map(([text, week, total]) => ({ text, week, total })),
    'adminSearch:find': (a) => [{ kind: 'venue', id: 'o1', title: 'Atomino', subtitle: 'Mia', organizerId: 'o1', status: 'active' }, { kind: 'place', id: 'p1', title: 'Atomino', subtitle: 'Brückenstraße 2', organizerId: 'o1', status: 'published', image: pic('v1'), categories: ['bar'] }, { kind: 'event', id: 'ev1_0', title: 'Kneipenquiz im Atomino', subtitle: 'Fr. 20 Uhr', organizerId: null, status: 'pending', image: null, categories: ['quiz'] }].filter((h) => h.title.toLowerCase().includes(a.text.toLowerCase())),
    'adminContent:venues': names.map((_, i) => venue(i)),
    'adminContent:houseOrganizer': 'house1',
    'adminContent:users': ['Mia Beispiel', 'Jonas Beispiel', 'Test Konto', 'Lena Beispiel'].map((name, i) => ({ _id: 'us' + i, _creationTime: now - i * 20 * D, name, email: name.split(' ')[0].toLowerCase() + '@example.org', isAdmin: i === 3, bannedAt: i === 2 ? now - D : null, banFull: false, memberships: i === 0 ? [{ organizerId: 'o1', organizerName: 'Atomino', role: 'owner' }] : [] })),
    'adminContent:overview': { open: {}, coverage: [{ cityId: 'c1', cityName: 'Chemnitz', citySlug: 'chemnitz', days: counts.map((count, i) => ({ date: new Date(day0 + i * D + 12 * H).toISOString().slice(0, 10), from: day0 + i * D, count })) }], numbers: { users: 1940, organizers: 12, places: 418, publishedEvents: 1204, activeDeals: 9, plans7d: 312, redemptions7d: 48 } },
    'adminContent:places': names.map((name, i) => ({ _id: 'p' + i, name, address: 'Brückenstraße ' + (i + 1), organizerName: i % 2 ? name : null, organizerId: i % 2 ? 'o' + i : null, image: i % 3 ? pic('v' + i) : null, categories: [cats[i]], status: i === 3 ? 'hidden' : 'published', pendingChange: null, stale: i === 4, gaps: i % 4 === 1 ? ['hours', 'picture'] : [], isHouse: false })),
    'adminContent:deals': [0, 1, 2].map((i) => ({ _id: 'd' + i, title: ['Glühwein für zwei', 'Vier zahlen drei', 'Quiz-Runde aufs Haus'][i], placeName: names[i], organizerName: names[i], placeId: 'p' + i, organizerId: 'o' + i, status: i === 2 ? 'paused' : 'active', review: i ? null : 'pending', publishAt: null })),
    'adminContent:series': [0, 1].map((i) => ({ _id: 'se' + i, title: ['Kneipenquiz', 'Open Mic'][i], freq: 'weekly', weekday: 2 + i, startTime: '20:00', placeName: names[i], organizerName: names[i], organizerId: 'o' + i, status: 'active', review: null })),
    'admin:organizers': names.map((name, i) => ({ _id: 'o' + i, name })),
    'admin:auditLog': [0, 1, 2, 3].map((i) => ({ _id: 'a' + i, _creationTime: now - i * 3 * H, actorId: 'u1', actorName: ['Felix', 'Lena'][i % 2], asAdmin: i === 1, action: ['admin.event.approve', 'place.update', 'admin.trust.set', 'admin.drop.publish'][i], target: 'x' + i, organizerId: 'o1', detail: ['title', 'name,hours', 'new>trusted', null][i] })),
    'campaigns:adminList': [{ _id: 'ca1', look: { name: 'Bergbräu', color: '#1F5F3F', onColor: '#FFFFFF', accent: '#FFE9A3', logoUrl: null, line: null }, status: 'live', joined: 3, placesMax: 8, given: 41, rounds: 200, title: 'Runde aufs Haus', startsOn: null, endsOn: null }],
    'guides:adminList': { guides: [0, 1].map((i) => ({ _id: 'g' + i, title: ['Umsonst und draußen', 'Erstes Date'][i], status: i ? 'draft' : 'published', authorName: 'mitda', authorId: null, itemCount: 8, checkedAt: now - i * 50 * D, slug: 'x' + i, citySlug: 'chemnitz' })), authors: [{ _id: 'au1', name: 'mitda', house: true, guideCount: 2, image: null, bio: null }] },
    'guideIdeas:list': { ideas: [], thin: [] },
    'audience:latest': null,
    'redemptions:adminStats': { total: { week: 48, month: 160, guestsMonth: 402 }, organizers: [0, 1, 2].map((i) => ({ organizerId: 'o' + i, name: names[i], week: 20 - i * 4, month: 70 - i * 12 })), truncated: false },
    'adminContent:venue': null, 'facts:event': null, 'facts:place': null, 'program:event': null, 'ai:sourceRules': [],
  };
  const missing = (window.__missing = new Set());
  const Real = window.WebSocket;
  class Fake {
    constructor(url) { this.url = url; this.readyState = 0; this.qs = 0; this.ident = 0; this.ts = 1; setTimeout(() => { this.readyState = 1; this.onopen?.({}); }, 10); }
    addEventListener(n, f) { this['on' + n] = f; }
    removeEventListener() {}
    close() { this.readyState = 3; this.onclose?.({ code: 1000, reason: '' }); }
    tsOf(n) { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(n), true); return btoa(String.fromCharCode(...b)); }
    move(next, modifications) {
      const startVersion = { querySet: this.qs, identity: this.ident, ts: this.tsOf(this.first ? this.ts : 0) };
      this.first = true; this.ts++; Object.assign(this, next);
      const msg = { type: 'Transition', startVersion, endVersion: { querySet: this.qs, identity: this.ident, ts: this.tsOf(this.ts) }, modifications };
      setTimeout(() => this.onmessage?.({ data: JSON.stringify(msg) }), 5);
    }
    send(raw) {
      const m = JSON.parse(raw);
      if (m.type === 'ModifyQuerySet') this.move({ qs: m.newVersion }, m.modifications.map((q) => {
        if (q.type === 'Remove') return { type: 'QueryRemoved', queryId: q.queryId };
        const name = q.udfPath.replace('.js', '');
        if (!(name in Q)) missing.add(name);
        const v = Q[name];
        return { type: 'QueryUpdated', queryId: q.queryId, value: (typeof v === 'function' ? v(q.args[0]) : v) ?? null, logLines: [], journal: null };
      }));
      else if (m.type === 'Authenticate') this.move({ ident: m.baseVersion + 1 }, []);
      else if (m.type === 'Mutation' || m.type === 'Action') setTimeout(() => this.onmessage?.({ data: JSON.stringify({ type: m.type + 'Response', requestId: m.requestId, success: true, result: null, ts: this.tsOf(this.ts), logLines: [] }) }), 5);
    }
  }
  Object.assign(Fake, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  window.WebSocket = new Proxy(Real, { construct: (T, [url, p]) => (/\/api\/.*sync/.test(url) ? new Fake(url) : p === undefined ? new T(url) : new T(url, p)) });
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '');
  const jwt = `${b64({ alg: 'none' })}.${b64({ sub: 'u1|s1', iat: Math.floor(now / 1000), exp: Math.floor(now / 1000) + 86400 })}.x`;
  // No call of the page ever reaches the real backend.
  const realFetch = window.fetch;
  window.fetch = async (input, init) => {
    const url = String(input?.url ?? input);
    if (!/\/api\/(mutation|query|action|query_ts|query_at_ts)/.test(url)) return realFetch(input, init);
    const { path } = JSON.parse(init?.body ?? '{}');
    const value = path === 'auth:refreshSession' ? { kind: 'rotated', tokens: { accessToken: jwt, refreshToken: 'r', refreshTokenExpiresAt: now + 30 * D, userId: 'u1' } } : (typeof Q[path] === 'function' ? null : (Q[path] ?? null));
    return new Response(JSON.stringify({ status: 'success', value, logLines: [] }), { headers: { 'Content-Type': 'application/json' } });
  };
  const get = Storage.prototype.getItem;
  Storage.prototype.getItem = function (k) { return k.startsWith('__convexAuthJWT') ? jwt : k.startsWith('__convexAuthRefreshToken') ? 'r' : get.call(this, k); };
})();
