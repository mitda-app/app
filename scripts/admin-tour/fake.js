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
  const mapsReport = {
    at: now, minor: 41, problems: ['Suche fehlgeschlagen: „Kino“.'],
    kinds: { restaurant: 131, snack: 48, cafe: 57, bar: 71, pub: 22, shisha: 9, beergarden: 14, club: 11, venue: 17, theater: 9, museum: 24, culture: 12, play: 13, sport: 15, park: 21 },
    searches: ['Bar', 'Kneipe', 'Shisha Bar', 'Restaurant', 'Imbiss', 'Kino', 'Museum', 'Park'].map((q, i) => ({ q, found: 120 - i * 9, kept: 60, ...(q === 'Kino' ? { found: 0, kept: 0, error: 'x' } : i % 3 === 0 ? { cut: 'limited' } : {}) })),
    labels: [['Verein', 27], ['Sehenswürdigkeit', 17], ['Fußballverein', 11], ['Bekleidungsgeschäft', 6], ['Hotel', 4]].map(([label, n]) => ({ label, n })),
    panels: { round: now, read: 58, lost: 2, failed: 1, address: 58, hours: 44, website: 49, phone: 47, photos: 52, names: ['Hofcafé', 'Alte Post'], problems: [] },
  };
  const jobNames = ['Wetter holen', 'Quellen lesen', 'Funde einschätzen', 'Geplante Schalter umlegen', '„Beliebt“ berechnen', 'Texte und Bilder prüfen', 'Zahlen des Tages sichern', 'Fußwege berechnen', 'Alte Runden löschen', 'Termine der Serien anlegen'];
  const days = Array.from({ length: 30 }, (_, i) => ({ day: new Date(now - (29 - i) * D).toISOString().slice(0, 10), active: [120, 131, 128, 160, 240, 262, 150][i % 7] + i * 3, fresh: 10 + (i % 7) * 4, account: 60 }));
  const span = (k, ks) => ks.map((x, i) => ({ [k]: x, week: 40 - i * 3, month: 160 - i * 12 }));
  const out = (i) => ({ placeId: 'p' + i, name: names[i], image: i % 3 ? pic('o' + i) : null, category: cats[i], stage: ['open', 'asked', 'yes', 'account', 'no'][i % 5], due: i === 1 || i === 6, anchor: i < 2, events: 9 - i, channel: 'post', askedAt: now - i * D, openedAt: null, answeredAt: now - D, signer: null, address: 'Brückenstraße ' + i });
  const flagRow = (key, spec, rule, n) => ({ key, spec, rule, updatedAt: rule ? now - n * D : null, updatedBy: 'Felix', schedules: key === 'googleSheet' ? [{ id: 'sch1', at: now + 5 * D, rule: null }] : [], log: rule ? [{ id: 'l1', at: now - n * D, action: 'flag.set', by: 'Felix', detail: null }] : [] });
  const facts = (keys) => Object.fromEntries(keys.map((k) => [k, { state: 'ok' }]));
  const rel = {
    event: (how, i = 0) => ({ kind: 'event', id: 'ev1_' + i, title: titles[i], how, at: now + (i + 1) * D, image: i % 2 ? pic('q' + i) : null, categories: [cats[i]] }),
    place: (how, i = 1) => ({ kind: 'place', id: 'p' + i, title: names[i], how, image: pic('v' + i), categories: [cats[i]] }),
    venue: (how, i = 1) => ({ kind: 'venue', id: 'o' + i, title: names[i], how, image: pic('v' + i) }),
    user: (how) => ({ kind: 'user', id: 'us0', title: 'Mia Beispiel', how }),
    source: (how, light) => ({ kind: 'source', id: 's0', title: 'Theater am Fluss', how, light }),
  };
  const items = [rel.place('entry'), rel.event('entry', 1), rel.place('entry', 2), rel.event('entry', 2)];
  const relations = {
    event: () => [rel.place('at'), rel.venue('by'), rel.source('foundBy', 'act'), { kind: 'series', id: 'se0', title: 'Kneipenquiz', how: 'partOf' }, { kind: 'guide', id: 'g0', title: 'Umsonst und draußen', how: 'inList' }, { kind: 'drop', id: 'dr1', title: 'Schnee drauf, Bass drunter', how: 'inDrop', at: now + D }],
    place: () => [rel.venue('owner'), rel.source('fills'), rel.event('here', 1), rel.event('here', 2), { kind: 'deal', id: 'd0', title: 'Glühwein für zwei', how: 'offers', light: 'wait' }, { kind: 'campaign', id: 'ca1', title: 'Bergbräu', how: 'joins' }],
    venue: () => [rel.place('theirs'), rel.user('owner_role'), { kind: 'thread', id: 't0', title: 'Atomino', how: 'talk', at: now - 3 * H, light: 'wait' }, rel.event('next', 1), { kind: 'deal', id: 'd1', title: 'Vier zahlen drei', how: 'offers' }],
    deal: () => [rel.place('valid'), rel.venue('by')], series: () => [rel.place('at'), rel.venue('by'), rel.event('date', 0), rel.event('date', 3)],
    source: () => [rel.place('allThere'), rel.event('found', 1), rel.event('found', 2), { kind: 'job', id: 'read sources', title: '', how: 'reads' }],
    user: () => [rel.venue('owner_role'), rel.place('theirs')], guide: () => items, drop: () => items, link: () => [rel.place('subject')], campaign: () => [rel.place('joined'), rel.place('joined', 2)],
    thread: () => [rel.venue('talksTo'), rel.place('theirs'), rel.user('owner_role')], job: (id) => (id === 'read sources' ? [rel.source('failed', 'act')] : []), log: () => [rel.event('subject', 1), rel.user('did')], announcement: () => [rel.event('leadsTo', 1)],
  };
  const Q = {
    'users:me': { _id: 'u1', name: 'Felix', email: 'admin@example.org', isAdmin: true, setupDoneAt: now - 90 * D, citySlug: 'chemnitz', interests: ['bar'], birth: { year: 1998, month: 4 }, terms: { version: '2099-01-01', at: now } },
    'auth:isAuthenticated': true, 'devices:blocked': false, 'compat:check': { min: 0 },
    'cities:list': cities,
    'manage:myOrganizers': { isAdmin: true, organizers: [] },
    'digest:today': { lanes: { requests: 2, review: 9, placeChanges: 0, awareness: 0, messages: 2, reports: 0, mail: 0, repairs: 1, guesses: 0, flags: 0 }, total: 14, stuck: [], thin: [], line: '' },
    'finds:sources': Array.from({ length: 9 }, (_, i) => src(i, i === 0 ? { fails: 3, error: 'http 403', count: 0, checkedAt: now - 3 * D } : i === 5 ? { name: 'Google Maps', kind: 'maps', url: null, report: mapsReport } : {})),
    'finds:autoLog': [0, 1, 2, 3].map((i) => ({ _id: 'al' + i, at: now - i * H, sourceName: 'Stadtmagazin', what: i ? 'new' : 'price,time', event: { _id: 'ev0_' + i, title: titles[i] } })),
    'finds:queue': [], 'finds:foundPlaces': { total: 0, places: [] }, 'judge:unsorted': [], 'repair:open': [], 'inbox:claims': [],
    'jobs:list': jobNames.map((label, i) => ({ name: ['weather sync', 'read sources', 'judge what waits', 'apply flag schedules', 'hype', 'moderation', 'numbers snapshot', 'refresh walking times', 'delete old rounds', 'materialize event series'][i], label, okAt: now - (i ? i * 20 * M : 4 * H), error: i ? null : 'Error: fetch failed 503', broken: i === 0 })),
    'ai:overview': { on: true, cap: 5000000, today: 840000, month: 14200000, tasks: ['listing', 'detail', 'duplicates', 'categories', 'draft', 'guides', 'moderation'].map((task, i) => ({ task, on: i !== 3, calls: 12 - i, up: i, cost: 90000 * (4 - i), last: Array.from({ length: 10 }, (_, k) => (k + i) % 4 !== 0) })) },
    'outreach:list': { places: names.map((_, i) => out(i)), today: ['p0', 'p1', 'p6', 'p5'], counts: { open: 3, asked: 3, yes: 2, account: 2, no: 2 } },
    'inbox:list': { entries, counts: { report: 0, request: 2, review: 9, look: 0, mail: 0, message: 2 }, clear: false },
    'threads:adminList': [0, 1, 2].map((i) => ({ _id: 't' + i, name: ['Kaffeesatz', 'Haus Einsiedel', 'Atomino'][i], image: i ? null : pic('t'), organizerId: i === 1 ? null : 'o' + i, requestId: null, email: i === 1 ? 'x@example.org' : undefined, adminUnread: i < 2 ? 1 : 0, lastAt: now - (i + 1) * 3 * H, last: { author: 'Mia', text: 'Können wir das Bild tauschen?', via: 'app', files: 0 } })),
    'program:week': week,
    'pulse:adminStats': { installs: 3870, online: 14, truncated: false, days, weeks: [0, 1, 2, 3, 4].map((i) => ({ from: new Date(now - (35 - i * 7) * D).toISOString().slice(0, 10), fresh: 90 + i * 10, active: 900 + i * 76, planners: 200 + i * 9, back1: 40, back7: 30, back28: 20 })), months: [{ active: 3410 }, { active: 3870 }], platforms: { ios: 2100, android: 1300, web: 470 }, versions: [{ version: '1.102.0', count: 240 }], cities: [], shares: [], funnel: [], actions: [], uses: [], asks: [], first: { shown: 0, picked: 0 } },
    'drop:adminList': [{ _id: 'dr1', title: 'Schnee drauf, Bass drunter', status: 'scheduled', publishAt: now + 1.1 * D, itemCount: 4, first: items.slice(0, 3) }, { _id: 'dr2', title: 'Glühwein und Bass', status: 'published', publishAt: now - 6 * D, itemCount: 5, first: items.slice(1, 4) }, { _id: 'dr3', title: 'Nikolaus kann tanzen', status: 'published', publishAt: now - 13 * D, itemCount: 5, first: items.slice(1, 4) }],
    'announcements:adminList': [{ _id: 'an1', title: 'Update ist da', art: 'smiling', audience: 'guests', status: 'published', startsAt: now - D, endsAt: now + 3 * D, push: false, pushedAt: null }, { _id: 'an2', title: 'Silvester wird groß', art: 'cheering', audience: 'guests', status: 'draft', startsAt: now + 4 * D, endsAt: now + 7 * D, push: false, pushedAt: null }],
    'flags:list': { flags: [flagRow('dealClaims', { kind: 'kill', default: true, owner: 'felix', expires: 'never', about: 'Deals einlösen, überhaupt' }, null, 0), flagRow('googleSheet', { kind: 'release', default: false, owner: 'felix', expires: '2027-01-04', about: 'Google-Anmeldung auf Android im Konten-Fenster des Systems' }, { state: 'targeted', value: true, audience: { admins: true }, percent: 100 }, 4), flagRow('searchMisses', { kind: 'release', default: false, owner: 'felix', expires: '2027-06-01', about: 'Suchen ohne Treffer zählen' }, null, 0)], unknown: [] },
    'flags:audienceOptions': { cities: [{ slug: 'chemnitz', name: 'Chemnitz' }], versions: [] },
    'flags:mine': {}, 'flags:rules': {},
    'legal:adminList': [{ doc: 'partners', version: new Date(now + 10 * D).toISOString().slice(0, 10), online: true, draft: false, waiting: 3, open: 1 }, { doc: 'terms', version: '2026-11-25', online: true, draft: true, waiting: 0, open: 0 }, { doc: 'privacy', version: '2026-12-01', online: true, draft: false, waiting: 0, open: 0 }, { doc: 'giveaways', version: '2026-12', online: false, draft: false, waiting: 0, open: 0 }, { doc: 'imprint', version: '2026-11-25', online: true, draft: false, waiting: 0, open: 0 }],
    'links:adminList': [0, 1, 2, 3].map((i) => ({ _id: 'li' + i, title: ['Neue Bar am Brühl', 'So war das Lichterfest', 'Zehn Tipps für den Winter', 'Quiz im Atomino'][i], platform: i % 2 ? 'instagram' : 'web', url: 'https://example.org', image: i % 3 ? null : pic('l' + i), imageHidden: false, inFeed: i < 2, pending: false, site: 'Stadtmagazin', author: null, about: i > 1 ? { kind: 'place', _id: 'p' + i, name: names[i] } : null, at: now - i * D, publishedAt: now })),
    'links:forEditor': { asAdmin: true, links: [] },
    'replies:list': [{ _id: 'r1', kind: 'return', title: 'Bild fehlt', body: 'Schick uns bitte noch ein Bild von {venue}, dann geht’s live.' }, { _id: 'r2', kind: 'message', title: 'Willkommen', body: 'Schön, dass ihr dabei seid!' }],
    'adminSearch:misses': [['karaoke', 4, 9], ['schlittschuh', 6, 6], ['silvester uni', 5, 5], ['flohmarkt', 0, 4]].map(([text, week, total]) => ({ text, week, total })),
    'adminSearch:find': (a) => [{ kind: 'venue', id: 'o1', title: 'Atomino', subtitle: 'Mia', organizerId: 'o1', status: 'active' }, { kind: 'place', id: 'p1', title: 'Atomino', subtitle: 'Brückenstraße 2', organizerId: 'o1', status: 'published', image: pic('v1'), categories: ['bar'] }, { kind: 'event', id: 'ev1_0', title: 'Kneipenquiz im Atomino', subtitle: 'Fr. 20 Uhr', organizerId: null, status: 'pending', image: null, categories: ['quiz'] }].filter((h) => h.title.toLowerCase().includes(a.text.toLowerCase())),
    'adminContent:venues': names.map((_, i) => venue(i)),
    'adminContent:houseOrganizer': 'house1',
    'adminContent:users': ['Mia Beispiel', 'Jonas Beispiel', 'Test Konto', 'Lena Beispiel'].map((name, i) => ({ _id: 'us' + i, _creationTime: now - i * 20 * D, name, email: name.split(' ')[0].toLowerCase() + '@example.org', isAdmin: i === 3, bannedAt: i === 2 ? now - D : null, banFull: false, memberships: i === 0 ? [{ organizerId: 'o1', organizerName: 'Atomino', role: 'owner' }] : [] })),
    'adminContent:overview': { open: {}, coverage: [{ cityId: 'c1', cityName: 'Chemnitz', citySlug: 'chemnitz', days: counts.map((count, i) => ({ date: new Date(day0 + i * D + 12 * H).toISOString().slice(0, 10), from: day0 + i * D, count })) }], numbers: { users: 1940, organizers: 12, places: 418, publishedEvents: 1204, activeDeals: 9, plans7d: 312, redemptions7d: 48 } },
    'adminContent:places': names.map((name, i) => ({ _id: 'p' + i, name, address: 'Brückenstraße ' + (i + 1), organizerName: i % 2 ? name : null, organizerId: i % 2 ? 'o' + i : null, image: i % 3 ? pic('v' + i) : null, categories: [cats[i]], status: i === 3 ? 'hidden' : 'published', pendingChange: null, stale: i === 4, gaps: i % 4 === 1 ? ['hours', 'picture'] : [], isHouse: false })),
    'adminContent:deals': [0, 1, 2].map((i) => ({ _id: 'd' + i, title: ['Glühwein für zwei', 'Vier zahlen drei', 'Quiz-Runde aufs Haus'][i], placeName: names[i], organizerName: names[i], placeId: 'p' + i, organizerId: 'o' + i, perk: 'Zwei zum Preis von einem', validWeekdays: [4, 5], status: i === 2 ? 'paused' : 'active', review: i ? null : 'pending', publishAt: null })),
    'adminContent:series': [0, 1].map((i) => ({ _id: 'se' + i, title: ['Kneipenquiz', 'Open Mic'][i], freq: 'weekly', weekday: 2 + i, startTime: '20:00', placeId: 'p' + i, placeName: names[i], organizerName: names[i], organizerId: 'o' + i, status: 'active', review: null })),
    'admin:organizers': names.map((name, i) => ({ _id: 'o' + i, name })),
    'admin:auditLog': [0, 1, 2, 3].map((i) => ({ _id: 'a' + i, _creationTime: now - i * 3 * H, actorId: 'u1', actorName: ['Felix', 'Lena'][i % 2], asAdmin: i === 1, action: ['admin.event.approve', 'place.update', 'admin.trust.set', 'admin.drop.publish'][i], target: 'x' + i, organizerId: 'o1', detail: ['title', 'name,hours', 'new>trusted', null][i] })),
    'campaigns:adminList': [{ _id: 'ca1', look: { name: 'Bergbräu', color: '#1F5F3F', onColor: '#FFFFFF', accent: '#FFE9A3', logoUrl: null, line: null }, status: 'open', minGroupSize: 4, perk: 'Eine Runde Helles', first: [rel.place('joined'), rel.place('joined', 2)], joined: 3, placesMax: 8, given: 41, rounds: 200, title: 'Runde aufs Haus', startsOn: null, endsOn: null }],
    'guides:adminList': { guides: [0, 1].map((i) => ({ _id: 'g' + i, title: ['Umsonst und draußen', 'Erstes Date'][i], status: i ? 'draft' : 'published', authorName: 'mitda', authorId: null, itemCount: 8, first: items.slice(0, 3), checkedAt: now - i * 50 * D, slug: 'x' + i, citySlug: 'chemnitz' })), authors: [{ _id: 'au1', name: 'mitda', house: true, guideCount: 2, image: null, bio: null }] },
    'guideIdeas:list': { ideas: [], thin: [] },
    'audience:latest': null,
    'redemptions:adminStats': { total: { week: 48, month: 160, guestsMonth: 402 }, organizers: [0, 1, 2].map((i) => ({ organizerId: 'o' + i, name: names[i], week: 20 - i * 4, month: 70 - i * 12 })), truncated: false },
    'ai:sourceRules': [],
    // Opened things and what they hang together with (scripts for ADMIN.md "Rework v6").
    'relations:of': ({ kind, id }) => relations[kind]?.(id) ?? [],
    'facts:event': (a) => ({ _id: a.eventId, side: 'admin', cityId: 'c1', organizerId: 'o1', organizerName: 'Atomino', status: 'published', review: null, reviewNote: null, source: 'organizer', sourceUrl: null, reader: null, seriesId: null, title: 'Kneipenquiz', subtitle: null, startsAt: now + D, endsAt: null, placeId: 'p1', categories: ['games'], setting: 'indoor', isFree: false, priceMin: 300, priceMax: null, ageMin: null, ageMax: null, ticketUrl: null, description: 'Sechs Runden, vier Köpfe, ein Pokal aus Pappe.', awareness: [], awarenessPending: [], awarenessNote: null, placeName: 'Atomino', program: [], ...base, image: pic('q'), facts: facts(['title', 'when', 'place', 'categories', 'setting', 'price', 'age', 'ticket', 'description', 'picture', 'awareness', 'program']) }),
    'program:event': (a) => ({ _id: a.eventId, title: 'Kneipenquiz', status: a.eventId === 'ev1_0' ? 'draft' : 'published', review: a.eventId === 'ev1_0' ? 'pending' : null, found: false, sourceUrl: null, placeId: 'p1', organizerId: 'o1', tier: null, fitAgeMin: null, fitAgeMax: null, hype: null, hypeOverride: null }),
    'facts:place': (a) => ({ _id: a.placeId, side: 'admin', organizerId: 'o1', organizerName: 'Atomino', status: 'published', canBook: true, name: 'Atomino', address: 'Moritzstraße 20', lat: 50.83, lng: 12.92, categories: ['club'], tags: [], setting: 'indoor', priceLevel: 1, hours: null, ageMin: null, ageMax: null, description: null, website: 'https://atomino.example', bookingUrl: null, phone: null, awareness: [], awarenessPending: [], awarenessNote: null, ...base, image: pic('v1'), pendingChange: null, reviewNote: null, gaps: ['hours'], verifiedAt: now - 40 * D, hoursDraft: null, facts: facts(['name', 'address', 'categories', 'setting', 'priceLevel', 'hours', 'age', 'description', 'website', 'booking', 'phone', 'picture', 'awareness', 'tags']) }),
    'adminContent:place': (a) => ({ _id: a.placeId, cityId: 'c1', name: 'Atomino', address: 'Moritzstraße 20', lat: 50.83, lng: 12.92, radiusM: null, entrances: [], categories: ['club'], setting: 'indoor', priceLevel: 1, tags: [], hours: null, status: 'published', tier: 'normal', hype: null, hypeOverride: null, verifiedAt: now - 40 * D, stale: false, pendingChange: null, reviewNote: null, gaps: ['hours'], ...base, imageUrl: null, organizerId: 'o1', organizerName: 'Atomino', isHouse: false, description: null }),
    'adminContent:venue': (a) => ({ ...venue(1), _id: a.organizerId, cityId: 'c1', contactName: 'Mia', contact: 'mia@example.org', note: null, trustSet: false, since: now - 200 * D, program: { events: [{ _id: 'ev1_0', title: 'Kneipenquiz', startsAt: now + D, status: 'published', publishAt: null, review: null, unseen: false }], deals: [{ _id: 'd1', title: 'Vier zahlen drei', status: 'active', publishAt: null, review: null, placeName: 'Atomino' }] }, lastMessage: { body: 'Können wir das Bild tauschen?', from: 'venue', at: now - 3 * H }, timeline: [], members: [{ membershipId: 'm1', userId: 'us0', name: 'Mia Beispiel', role: 'owner', hasEmail: true }], liveEvents: 6, activeDeals: 1, threadId: 't0', unread: 1, waitingItems: { events: [], deals: [], series: [], placeChanges: [], awareness: [], unseen: { events: [], deals: [], series: [] } } }),
    'adminContent:user': (a) => Q['adminContent:users'].find((u) => u._id === a.userId) ?? Q['adminContent:users'][0],
    'adminContent:deal': (a) => ({ _id: a.dealId, title: 'Glühwein für zwei', description: null, validWeekdays: [4, 5], validFromTime: '18:00', validToTime: '21:00', validFromDate: null, validToDate: null, ageMin: 18, ageMax: null, titleAlcoholFree: null, cap: null, perGuest: null, rules: [], finePrint: null, tiers: [{ minGroupSize: 2, perk: 'Zwei Glühwein zum Preis von einem' }], status: 'active', publishAt: null, review: a.dealId === 'd0' ? 'pending' : null, reviewNote: null, placeId: 'p1', placeName: 'Atomino', organizerId: 'o1', organizerName: 'Atomino' }),
    'adminContent:oneSeries': (a) => ({ _id: a.seriesId, cityId: 'c1', title: 'Kneipenquiz', categories: ['games'], setting: 'indoor', isFree: true, priceMin: null, priceMax: null, ageMin: null, ageMax: null, startTime: '20:00', durationMin: 180, freq: 'weekly', weekday: 2, nth: null, startsOn: '2026-10-01', endsOn: null, description: null, status: 'active', review: null, reviewNote: null, placeId: 'p1', placeName: 'Atomino', organizerId: 'o1', organizerName: 'Atomino' }),
    'threads:adminGet': (a) => ({ thread: { _id: a.threadId ?? 't0', lastAt: now - 3 * H, lastFrom: 'venue', unread: 1, seen: false }, messages: [{ _id: 'm1', _creationTime: now - 5 * H, from: 'admin', via: 'app', body: 'Hey Mia, ihr seid live. Schaut mal drüber!', author: 'Felix' }, { _id: 'm2', _creationTime: now - 3 * H, from: 'venue', via: 'app', body: 'Sieht gut aus. Können wir das Bild tauschen?', author: 'Mia' }], more: false, organizerId: 'o1', name: 'Atomino', venue: { image: pic('v1') }, members: [], reach: 'mail', replyByMail: true }),
    'drop:adminGet': (a) => ({ _id: a.dropId, citySlug: 'chemnitz', title: 'Schnee drauf, Bass drunter', intro: 'Drei Orte, die warm halten.', publishAt: now + 1.1 * D, status: 'scheduled', en: null, items: items.map((x) => ({ kind: x.kind, id: x.id, title: x.title, blurb: 'Weil es da schneit.', missing: false, image: x.image, categories: x.categories, startsAt: x.at ?? null, placeName: null })) }),
    'guides:adminGet': (a) => ({ _id: a.guideId, citySlug: 'chemnitz', slug: 'x0', title: 'Umsonst und draußen', intro: '', authorId: 'au1', status: 'published', checkedAt: now - 5 * D, items: items.map((x) => ({ kind: x.kind, id: x.id, title: x.title, why: 'Kostet nichts.', startsAt: x.at ?? null, placeName: null, missing: false })) }),
    'ai:task': (a) => ({ task: a.task, currency: 'USD', on: true, learns: true, rules: [], corrections: [], days: days.map((d, i) => ({ day: d.day, calls: 5, up: 1, cost: 20000, kept: i % 5, changed: i % 2 })) }),
    'outreach:detail': { code: 'abc', email: 'a@example.org', mail: { threadId: 't0', at: now - D, fromThem: true, unread: 1, text: 'Klingt gut, ruft mal an.' }, website: null, picturesOff: false, photographer: null, version: null, via: null, person: 'Mia', note: null, log: [{ at: now - 2 * D, what: 'asked.mail', note: null, byAdmin: true }] },
    'drop:candidates': [], 'guides:tipOf': '', 'admin:pending': null,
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
