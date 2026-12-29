import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

import { richBlocks } from './lib/mailHtml';
import { MAIL_KINDS, MAIL_STATES } from './lib/mailState';
import { homeAnswerV } from './lib/reminder';
import { hintV, ratingV } from './lib/visits';

// See docs/tech/DATA_MODEL.md. Times are epoch ms (UTC); render in the city's timezone.
export const setting = v.union(v.literal('indoor'), v.literal('outdoor'), v.literal('mixed'));
export const vMailKind = v.union(...MAIL_KINDS.map((k) => v.literal(k)));
export const vMailState = v.union(...MAIL_STATES.map((s) => v.literal(s)));
/** One provider's report on a day of mails in our name (convex/lib/dmarc.ts). */
export const dmarcReport = { org: v.string(), reportId: v.string(), domain: v.string(), policy: v.string(), from: v.number(), to: v.number(), sources: v.array(v.object({ ip: v.string(), count: v.number(), ok: v.boolean() })) };
// Editorial quality (docs/tech/RANKING.md). Unset = 'normal' on places, "like its place" on events. Admins only.
export const tier = v.optional(v.union(v.literal('highlight'), v.literal('normal'), v.literal('listed')));
// Venue dashboard (docs/tech/MANAGE.md). 'pending' = waits for admin review, 'rejected' = admin said no.
/** What an event's Place says about its tickets, by hand (convex/manage.ts `setTickets`): none left, or only at the door. */
export const tickets = v.optional(v.union(v.literal('soldOut'), v.literal('door')));
/** "Später veröffentlichen" (convex/manage.ts `publishDue`): a draft that goes live by itself then. `publishOk`: an admin approved or saved it, so nobody looks again. */
const publishLater = { publishAt: v.optional(v.number()), publishOk: v.optional(v.literal(true)) };
const review = v.optional(v.union(v.literal('pending'), v.literal('rejected')));
// A brand's look on a deal it pays for (docs/tech/CAMPAIGNS.md): its colours are data, checked for contrast when saved (lib/campaign.ts).
export const brandLook = v.object({ name: v.string(), color: v.string(), onColor: v.string(), accent: v.string(), logoUrl: v.optional(v.string()), line: v.optional(v.string()) });
// Optional picture of a place or event (docs/tech/DATA_MODEL.md#images). imageId (upload) wins over imageUrl (pasted link).
// imageHidden = show no picture at all, not even the place's or the brand fallback.
// Clients only ever get storage URLs: links and stock photos are copied into storage by convex/mirror.ts (privacy).
// How the owner framed their picture (docs/tech/DATA_MODEL.md#images): x / y = the point of the photo (0..1 of its width /
// height) that stays in view, zoom ≥ 1 over filling the frame, fit = always crop / always whole (unset: decided per frame).
export const imageCrop = v.object({ x: v.number(), y: v.number(), zoom: v.number(), fit: v.optional(v.union(v.literal('fill'), v.literal('whole'))) });

export const imageFields = {
  imageUrl: v.optional(v.string()),
  imageCrop: v.optional(imageCrop), // for the own picture (upload or link); gone when that picture changes
  imageCopyId: v.optional(v.id('_storage')), // our copy of imageUrl; cleared when the link changes
  imageId: v.optional(v.id('_storage')),
  imageHidden: v.optional(v.boolean()),
  // Whose picture `imageUrl` is, when the finder took it from a source's page (docs/tech/FINDS.md "Pictures"): shown as
  // "Foto: …" with a link to that page. Gone when someone sets another picture.
  imageCredit: v.optional(v.object({ creator: v.string(), pageUrl: v.string() })),
  // Free Wikimedia Commons photo found once at creation by convex/stock.ts when there is no own picture; shown with its credit.
  // storageId = our copy of `url` (may be shared by several entries, so never deleted with one of them).
  stockImage: v.optional(
    v.object({
      url: v.string(),
      storageId: v.optional(v.id('_storage')),
      title: v.string(),
      creator: v.string(),
      license: v.string(),
      licenseUrl: v.string(),
      pageUrl: v.string(),
    }),
  ),
};
// Social proof (docs/tech/HYPE.md). `hype` is written by the hourly job (convex/hype.ts), `hypeOverride` by admins only.
export const hypeOverride = v.union(v.literal('never'), v.literal('beliebt'), v.literal('angesagt'), v.literal('geheimtipp'));
const hypeFields = {
  hype: v.optional(v.union(v.literal('beliebt'), v.literal('angesagt'))),
  hypeOverride: v.optional(hypeOverride),
  tonightUntil: v.optional(v.number()), // "Heute was los" until then (the night's or the event's end); in the past = nothing. Written by the hourly job
};
// Awareness signals: keys of the fixed list in convex/lib/awareness.ts (docs/tech/MANAGE.md). `awareness` is what guests see;
// a venue's new claims wait in `awarenessPending` for an admin. Both are unset when empty.
const awarenessFields = {
  awareness: v.optional(v.array(v.string())),
  awarenessPending: v.optional(v.array(v.string())),
  awarenessNote: v.optional(v.string()), // why the last claim was rejected; gone with the next save
};
/** lib/terms.ts TermsNotice */
const termsNotice = v.object({
  version: v.string(),
  since: v.optional(v.number()),
  at: v.optional(v.number()),
  how: v.optional(v.union(v.literal('mail'), v.literal('app'))),
  mails: v.array(v.string()),
  bounced: v.optional(v.boolean()),
  warned: v.optional(v.boolean()),
});
export const legalDoc = v.union(v.literal('partners'), v.literal('terms'), v.literal('privacy'), v.literal('imprint'), v.literal('giveaways'));
export const role = v.union(v.literal('owner'), v.literal('manager'), v.literal('staff'));
// Opening hours of a place (convex/lib/hours.ts): city-local minutes of the day, `to <= from` = ends the next day.
const hourRanges = v.array(v.object({ from: v.number(), to: v.number() }));
export const hours = v.object({
  week: v.array(hourRanges), // Mon … Sun
  unset: v.optional(v.array(v.number())), // weekdays (0 = Mon) nobody has answered: not "closed", missing
  eventsOnly: v.optional(v.literal(true)), // no regular hours, open for its events only: then all seven days are in `unset`
  exceptions: v.optional(v.array(v.object({ date: v.string(), ranges: hourRanges }))), // 'YYYY-MM-DD', [] = closed
  source: v.optional(v.union(v.literal('osm'), v.literal('maps'))), // imported from OpenStreetMap / Google Maps and not edited since (credit on the place page)
});

// A way into a big site: a point with an optional name ("Eingang Nord").
export const entrance = v.object({ name: v.optional(v.string()), lat: v.number(), lng: v.number() });
// One act of an event's programme. `stage` is a name only, no position.
export const slot = v.object({ title: v.string(), startsAt: v.number(), endsAt: v.optional(v.number()), stage: v.optional(v.string()) });
// The description (convex/lib/description.ts, docs/tech/DESCRIPTIONS.md): as written, and the model's translation into
// the other app language (`lang` = the language of `text`), cleared on every edit and written again after it.
export const descriptionFields = {
  description: v.optional(v.string()),
  descriptionAlt: v.optional(v.object({ lang: v.union(v.literal('de'), v.literal('en')), text: v.string() })),
};
// How a group gets from one evening stop to the next (convex/transit.ts, evenings).
export const travelMode = v.union(v.literal('walk'), v.literal('transit'), v.literal('car'));
// One stop of a built evening (`evenings.stops`, `plans.stops`): a reference with the time the engine gave.
export const eveningStop = v.object({
  kind: v.union(v.literal('event'), v.literal('place')),
  id: v.string(),
  at: v.number(),
  end: v.optional(v.number()),
  // How the group gets here from the stop before (unset on the first stop): the engine's pick or the saver's change.
  mode: v.optional(travelMode),
});

// What a source says about one event (convex/lib/extract.ts `Fact`; docs/tech/FINDS.md). Prices in euro cents.
export const fact = v.object({
  key: v.string(),
  title: v.string(), // as written, whole
  name: v.optional(v.string()), // the model's split of it (convex/lib/subtitle.ts); not part of `finds.sig`
  subtitle: v.optional(v.string()),
  startsAt: v.number(),
  endsAt: v.optional(v.number()),
  noTime: v.optional(v.boolean()),
  venue: v.optional(v.string()),
  url: v.optional(v.string()),
  ticketUrl: v.optional(v.string()),
  isFree: v.optional(v.boolean()),
  priceMin: v.optional(v.number()),
  priceMax: v.optional(v.number()),
  ageMin: v.optional(v.number()),
  cancelled: v.optional(v.boolean()),
  categories: v.optional(v.array(v.string())),
  setting: v.optional(setting),
  description: v.optional(v.string()), // the model's own summary (a draft: applied only when an admin decides), never the source's words
  image: v.optional(v.string()),
  imageCredit: v.optional(v.string()),
});
// A place as OpenStreetMap or Google Maps has it. key = 'node/123' (OSM), '0x47a7…:0x8d66…' (Maps).
// `shows`: what the model saw on it, in a few words: what the admin's pick is learned from (lib/note.ts `notePlace`).
const spotPhoto = v.object({ url: v.string(), creator: v.string(), pageUrl: v.string(), storageId: v.optional(v.id('_storage')), shows: v.optional(v.string()) });
// What a venue's website says of it besides hours and events (lib/extract.ts `SiteSaid`).
export const siteFields = {
  ...{ setting: v.optional(setting), priceLevel: v.optional(v.number()), tags: v.optional(v.array(v.string())), ageMin: v.optional(v.number()), ageMax: v.optional(v.number()) },
  ...{ bookingUrl: v.optional(v.string()), phone: v.optional(v.string()), awareness: v.optional(v.array(v.string())) },
};
export const siteSaid = v.object({ ...siteFields, categories: v.optional(v.array(v.string())), address: v.optional(v.string()) });

export const spot = v.object({
  key: v.string(),
  name: v.string(),
  lat: v.number(),
  lng: v.number(),
  address: v.optional(v.string()),
  category: v.optional(v.string()),
  hours: v.optional(v.string()), // its `opening_hours`, as written there (OSM)
  website: v.optional(v.string()),
  // Google Maps only (convex/maps.ts):
  week: v.optional(v.array(hourRanges)), // the week's hours, read from the place panel
  phone: v.optional(v.string()), // '+49…'
  priceLevel: v.optional(v.number()), // 1–3, from the list's "10–20 €"
  rating: v.optional(v.number()), // Google's stars and how many gave them, from the list: for admins on the "Neuer Place" card, never a guest's
  ratings: v.optional(v.number()), // 0: "Keine Rezensionen"
  closed: v.optional(v.boolean()), // "Dauerhaft geschlossen"
  readAt: v.optional(v.number()), // when its place panel was read (convex/maps.ts `took`): what the daily list leaves alone
  // The photo the place gets, with its author; `storageId`: our copy, for the "Neuer Place" card (clients load only copies).
  image: v.optional(spotPhoto),
  // The photos the model found fit, best first, each copied: the admin picks `image` from them on the card (finds.ts `pickPhoto`).
  photos: v.optional(v.array(spotPhoto)),
});

// What a Google Maps read brought (convex/maps.ts; in words: lib/maps.ts `searchProblems`, `panelProblems`), for the source's page.
export const searchReport = v.object({
  q: v.string(),
  found: v.number(), // entries in Google's list
  kept: v.number(), // of those: our kinds, near enough, known enough
  cut: v.optional(v.union(v.literal('limited'), v.literal('stuck'))), // Google showed only part of it; or it stopped loading
  error: v.optional(v.string()),
});
const mapsReport = v.object({
  at: v.number(), // the read it belongs to
  searches: v.array(searchReport),
  before: v.optional(v.array(searchReport)), // the read before, to notice a list that shrank
  kinds: v.record(v.string(), v.number()), // places by kind, each counted once
  labels: v.array(v.object({ label: v.string(), n: v.number() })), // Google's labels near us that are no kind of ours, most first
  minor: v.number(), // left out for too few ratings
  problems: v.array(v.string()), // in words, pushed when they change
  panels: v.optional(
    v.object({
      round: v.number(), // when it was planned: a panel of an older round is not read
      ...{ read: v.number(), lost: v.number(), failed: v.number() }, // lost: Maps shows no such place there
      ...{ hours: v.number(), website: v.number(), phone: v.number(), photos: v.number(), address: v.number() }, // how many of the read ones had it
      names: v.array(v.string()), // the lost ones, the first 20
      problems: v.optional(v.array(v.string())),
    }),
  ),
});

// What an admin corrected on a "Neuer Place" card before taking the place in (finds.ts `fixSpot`): place fields as
// `adminPatchPlace` (admin.ts) takes them, applied by "Aufnehmen". null: the source is wrong and there is none.
export const spotFix = {
  name: v.optional(v.string()),
  address: v.optional(v.string()),
  lat: v.optional(v.number()),
  lng: v.optional(v.number()),
  categories: v.optional(v.array(v.string())),
  hours: v.optional(v.union(hours, v.null())),
  website: v.optional(v.union(v.string(), v.null())),
  phone: v.optional(v.union(v.string(), v.null())),
  // What its website may say too (`foundSite`):
  tags: v.optional(v.array(v.string())),
  setting: v.optional(setting),
  priceLevel: v.optional(v.number()),
  ageMin: v.optional(v.union(v.number(), v.null())),
  ageMax: v.optional(v.union(v.number(), v.null())),
  description: v.optional(v.string()), // '': none
  bookingUrl: v.optional(v.union(v.string(), v.null())),
  awareness: v.optional(v.array(v.string())),
};

// What a found place's website says, read while it waits for an admin (finder.ts `foundSite`), so its card shows what
// taking it in would fill in. Gone once it is answered. `of`: the address it was read from.
export const foundSite = v.object({
  ...{ of: v.string(), at: v.number(), url: v.string(), asked: v.optional(v.boolean()) },
  ...{ facts: v.optional(siteSaid), kind: v.optional(v.string()), hours: v.optional(hours), description: v.optional(v.string()), eventsUrl: v.optional(v.string()) },
  image: v.optional(v.object({ url: v.string(), storageId: v.id('_storage') })), // our copy: the place's from "Aufnehmen" on
});

// "Aufnehmen mit Notiz": what the admin wrote and what the model did about it (convex/placeNote.ts). Gone once they saw it.
export const placeNote = v.object({
  ...{ text: v.string(), by: v.id('users'), at: v.number(), state: v.union(v.literal('running'), v.literal('done'), v.literal('failed')) },
  did: v.array(v.string()), // the facts it changed (lib/facts.ts `PlaceFact`)
  undone: v.array(v.string()), // facts whose new value was none we can take
  rules: v.array(v.string()), // what it remembers from now on
  left: v.optional(v.string()), // what it could not do, in its words
  error: v.optional(v.string()), // why it did nothing: 'ai cap', 'ai off', 'ai failed'
});

// Who set each guest-visible fact of a place or an event, or why it has none (convex/lib/facts.ts `Mark`): fact name →
// 'venue' | 'admin' | 'source' | 'ai' | 'stock' | 'default' | 'none:source' | 'none:ai'. Unset on older rows (inferred).
const origins = v.optional(v.record(v.string(), v.string()));

// One flag's rule (docs/tech/FLAGS.md §4; FlagRule in convex/lib/flags.ts). Values are checked on write by `ruleProblem`.
const surfaceV = v.union(v.literal('ios'), v.literal('android'), v.literal('web'));
export const flagRuleV = v.object({
  state: v.union(v.literal('default'), v.literal('targeted'), v.literal('everyone')),
  value: v.optional(v.union(v.boolean(), v.string())),
  weights: v.optional(v.record(v.string(), v.number())),
  audience: v.object({
    account: v.optional(v.union(v.literal('yes'), v.literal('no'))),
    surfaces: v.optional(v.array(surfaceV)),
    cities: v.optional(v.array(v.string())),
    minVersion: v.optional(v.string()),
    maxVersion: v.optional(v.string()),
    admins: v.optional(v.boolean()),
  }),
  percent: v.number(),
});

/** A new events page for a source whose old one broke (convex/repair.ts): the address, and what is listed there as proof. */
export const repair = v.object({
  ...{ was: v.string(), now: v.string(), count: v.number(), reason: v.string(), sure: v.union(v.literal('sure'), v.literal('fairly'), v.literal('unsure')), at: v.number() },
  samples: v.array(v.object({ title: v.string(), startsAt: v.number(), place: v.union(v.string(), v.null()), price: v.union(v.string(), v.null()) })),
});

// What the model judged of a find (convex/judge.ts): how sure it is and why, in a sentence, and the editors' rule it went by.
// Without `sure`: asked, no answer.
const sure = v.optional(v.union(v.literal('sure'), v.literal('fairly'), v.literal('unsure')));
const verdict = { at: v.number(), sure, why: v.optional(v.string()), rule: v.optional(v.id('aiRules')) };
/** May it go live unseen? `doubt`: what speaks against it (lib/judge.ts `DOUBTS`); none = nothing. */
export const gate = v.object({ ...verdict, doubt: v.optional(v.string()) });
export const twin = v.object({ ...verdict, same: v.optional(v.boolean()) });
/** A found place before anyone is asked: `name`: what is left of the source's once the town and the like are cut off. Left out: `finds.outAt`. */
export const fit = v.object({ ...verdict, name: v.optional(v.string()), nameWhy: v.optional(v.string()) });
/** What the model has against a public text or picture (lib/moderation.ts `Look`); no `kinds` = nothing. `marks`: passages of that text. */
export const look = v.object({ ...verdict, kinds: v.array(v.string()), marks: v.array(v.string()) });
/** Two categories that fit about equally: a person picks. */
export const guess = v.object({ first: v.string(), second: v.string(), why: v.string() });

export default defineSchema({
  // A region: the city and the towns around it (`towns`). Everything is scoped by it (docs/tech/DATA_MODEL.md "Regions").
  cities: defineTable({
    name: v.string(),
    slug: v.string(),
    timezone: v.string(),
    lat: v.number(),
    lng: v.number(),
  }).index('by_slug', ['slug']),

  // A town around a region's city (Flöha, Limbach-Oberfrohna, …). The city itself has no row: a place without `townId` is in it.
  towns: defineTable({
    cityId: v.id('cities'),
    name: v.string(), // as written in addresses, e.g. "Frankenberg/Sa." (convex/lib/town.ts matches it)
    slug: v.string(),
    lat: v.number(),
    lng: v.number(),
  }).index('by_city', ['cityId']),

  places: defineTable({
    binnedAt: v.optional(v.number()), // in the bin since then (convex/bin.ts): off every surface, back with "Wiederherstellen", gone for good after 30 days
    cityId: v.id('cities'),
    townId: v.optional(v.id('towns')), // unset = in the region's city; set from the address (convex/lib/town.ts)
    name: v.string(),
    lat: v.number(),
    lng: v.number(),
    // A big site (festival ground, park): how far it reaches from the pin, and its ways in (src/utils/near.ts).
    // Both unset = a point, like every bar. Set by admins, like the pin.
    radiusM: v.optional(v.number()),
    entrances: v.optional(v.array(entrance)),
    address: v.string(),
    categories: v.array(v.string()),
    setting,
    priceLevel: v.number(), // 1–3; 0 = none (a park)
    tags: v.array(v.string()), // e.g. alcohol_free_friendly, student, free
    like: v.optional(v.array(v.id('places'))), // places whose description resembles this one's (convex/embed.ts), closest first; unset = none
    also: v.optional(v.array(v.id('places'))), // "others also liked" (lib/hype.ts `alsoLiked`), written by the hourly job; unset = none
    verifiedAt: v.number(),
    status: v.union(v.literal('published'), v.literal('hidden')),
    tier,
    ...hypeFields,
    ...imageFields,
    organizerId: v.optional(v.id('organizers')), // unset = curated by admins, claimable
    ...descriptionFields,
    tip: v.optional(v.string()), // "Der Tipp": one insider line an admin wrote (docs/tech/GUIDES.md). German only.
    // Name/address edits by venues always wait for an admin (impersonation guard); so does an untrusted venue's description.
    pendingChange: v.optional(v.object({ name: v.string(), address: v.string(), description: v.optional(v.string()) })),
    reviewNote: v.optional(v.string()), // why the last name/address change was rejected
    hours: v.optional(hours), // unset = unknown
    website: v.optional(v.string()), // the venue's own site, from OpenStreetMap (docs/tech/FINDS.md "Places")
    hoursDraft: v.optional(hours), // read off the Place's own website, waiting for its people's "Stimmt so" (convex/draftPage.ts): only they see it, never guests
    websiteAt: v.optional(v.number()), // when the finder read that site (`finder.website`): once
    websiteKind: v.optional(v.string()), // what kind of place that site makes it sound like (the model's view, shown to admins only)
    mapsAt: v.optional(v.number()), // when its Google Maps panel was last read (convex/maps.ts `lookup`): again after 30 days
    // The deal blocker (convex/lib/redeem.ts DealBlock): unset = 14 nights, only the deal used; days 0 = off.
    dealBlock: v.optional(v.object({ days: v.number(), scope: v.union(v.literal('deal'), v.literal('place')) })),
    // "Reservieren" on a deal with the rule "Nur mit Reservierung": set by the Place or an admin, or read off its own website (`siteSaid`).
    bookingUrl: v.optional(v.string()),
    phone: v.optional(v.string()), // '+49371123456': digits with an optional leading plus (lib/manage.ts checkPhone)
    // The house's own age lock, like an event's (docs/tech/AGE.md): both unset = for everyone. Set by the Place or an admin, or stated on its website.
    ageMin: v.optional(v.number()),
    ageMax: v.optional(v.number()),
    ...awarenessFields,
    unseen: v.optional(v.literal(true)), // a trusted venue's new description is live and no admin has looked yet: the inbox's `look` lane
    // The link page, mitda.de/@handle (convex/placePage.ts, docs/tech/PLACE_LINK.md). All three set by the Place.
    handle: v.optional(v.string()), // 'weltecho': lower case, unique among places
    pageColor: v.optional(v.string()), // '#6B3FE0': the Place's own colour; the page's ground is its soft tone (lib/placePage.ts)
    pageLinks: v.optional(v.array(v.object({ id: v.string(), kind: v.string(), label: v.optional(v.string()), url: v.string() }))), // in the Place's order (lib/placePage.ts `checkLinks`)
    pageLine: v.optional(v.string()), // one sentence under the name
    pageLead: v.optional(v.string()), // what stands on top: 'event' (unset) | 'deal' | 'link'
    pageLogoId: v.optional(v.id('_storage')), // the round picture; unset = the Place's own picture
    // Links, sentence and logo are live at once and looked at afterwards: the inbox's `look` lane (convex/inbox.ts, kind 'page').
    pageUnseen: v.optional(v.literal(true)),
    pageNew: v.optional(v.array(v.string())), // what is new since we last looked: link ids, 'line', 'logo'
    picturesOff: v.optional(v.literal(true)), // its people said no to the picture release, or took it back (convex/outreach.ts): no picture of its own shows, on it or its events, until it has an account
    signCode: v.optional(v.string()), // the printed sign's address, mitda.de/s/<code> (convex/scans.ts): made once, never changed, so paper keeps working after a rename
    origins,
  })
    .index('by_sign_code', ['signCode'])
    .index('by_handle', ['handle'])
    .index('by_page_unseen', ['pageUnseen'])
    .index('by_city_status', ['cityId', 'status']) // also every status of a city (cityId prefix)
    .index('by_city_status_town', ['cityId', 'status', 'townId']) // cities.list: is anything on in a town (one read per town)
    .index('by_status_verified', ['status', 'verifiedAt']) // admin: stale places
    .index('by_pending_change', ['pendingChange']) // unset sorts first: gt(undefined) = "a change waits"
    .index('by_awareness_pending', ['awarenessPending'])
    .index('by_organizer', ['organizerId'])
    .index('by_unseen', ['unseen']),

  events: defineTable({
    binnedAt: v.optional(v.number()), // in the bin since then (convex/bin.ts): off every surface, back with "Wiederherstellen", gone for good after 30 days
    cityId: v.id('cities'),
    placeId: v.optional(v.id('places')),
    title: v.string(), // the short name: "Good Feeling"
    subtitle: v.optional(v.string()), // the rest: "Die 2010er Party". Typed by hand, or cut from a source's title (convex/lib/subtitle.ts)
    startsAt: v.number(),
    endsAt: v.optional(v.number()),
    longUntil: v.optional(v.number()), // = endsAt on a run of more than a week (an exhibition), else unset; every writer calls convex/lib/longRun.ts `markLongRun`
    runUntil: v.optional(v.union(v.number(), v.null())), // = endsAt on a run of one to seven days (a festival), else null; unset = not marked yet (`feed:backfillRuns`)
    categories: v.array(v.string()),
    setting,
    priceMin: v.optional(v.number()), // euro cents
    priceMax: v.optional(v.number()),
    isFree: v.boolean(),
    ageMin: v.optional(v.number()),
    ageMax: v.optional(v.number()),
    tier,
    ...hypeFields,
    fitAgeMin: v.optional(v.number()), // soft: the ages it suits best, ranking only (docs/tech/RANKING.md)
    fitAgeMax: v.optional(v.number()),
    ticketUrl: v.optional(v.string()),
    tickets, // unset = there are some, or nobody said
    source: v.string(), // 'sample' | 'manual' | 'organizer' | feed name
    sourceUrl: v.optional(v.string()),
    verifiedAt: v.number(),
    status: v.union(
      v.literal('draft'),
      v.literal('published'),
      v.literal('cancelled'),
      v.literal('hidden'),
      // A cinema showing someone put in a plan (convex/cinema.ts `asEvents`): live for plans, votes and "Wie war's?", never listed.
      v.literal('showing'),
    ),
    organizerId: v.optional(v.id('organizers')),
    ...imageFields,
    review,
    reviewNote: v.optional(v.string()), // admin's reason for a rejection, shown to the venue
    seriesId: v.optional(v.id('eventSeries')),
    occurrence: v.optional(v.string()), // 'YYYY-MM-DD' city-local date within the series; makes materialising idempotent
    detached: v.optional(v.boolean()), // edited on its own: series edits no longer touch it
    // Linked dates (convex/lib/dates.ts `datesKey`): a found event a source lists on several dates, one event per date.
    // Set by the finder on every event it brings; a group is the events with the same key.
    dates: v.optional(v.string()),
    ...descriptionFields,
    tip: v.optional(v.string()), // "Der Tipp": one insider line an admin wrote (docs/tech/GUIDES.md). German only.
    solo: v.optional(v.boolean()), // "Auch solo": good to go to alone (docs/tech/SOCIAL.md); places use the tag 'solo'
    program: v.optional(v.array(slot)), // the line-up, by start; unset when empty (convex/lib/program.ts)
    ...awarenessFields, // shown together with its place's
    announcedAt: v.optional(v.number()), // followers of the place were told once (convex/follows.ts)
    // Changes to events (convex/changes.ts, docs/tech/SOCIAL.md).
    cancelReason: v.optional(v.string()), // the venue's optional reason, shown with "abgesagt"
    changeKnown: v.optional(v.object({ startsAt: v.number(), placeId: v.optional(v.id('places')), cancelled: v.boolean() })), // what people last knew; set while a notice is due
    changed: v.optional(v.object({ at: v.number(), time: v.boolean(), place: v.boolean() })), // the last announced move, for the vote page
    unseen: v.optional(v.literal(true)), // live at once (trusted venue) and no admin has looked yet: the inbox's `look` lane
    // The open Verlosung as the cards show it (convex/giveaways.ts), a copy so a list reads nothing more; gone with the draw.
    giveaway: v.optional(v.object({ prize: v.string(), count: v.number(), drawAt: v.number() })),
    ...publishLater,
    origins,
  })
    .index('by_unseen', ['unseen'])
    .index('by_city_status_start', ['cityId', 'status', 'startsAt'])
    .index('by_city_status_long', ['cityId', 'status', 'longUntil']) // long runs still on (convex/feed.ts `eventsIn`)
    .index('by_city_status_run', ['cityId', 'status', 'runUntil', 'startsAt']) // shorter runs still on, and what is not marked yet (same place)
    .index('by_organizer_start', ['organizerId', 'startsAt'])
    .index('by_place_start', ['placeId', 'startsAt'])
    .index('by_series_occurrence', ['seriesId', 'occurrence'])
    .index('by_dates', ['dates', 'startsAt'])
    .index('by_review', ['review'])
    .index('by_awareness_pending', ['awarenessPending']), // unset sorts before every array: gte([]) = "has a claim waiting"

  // The cinema programme (docs/tech/CINEMA.md): read from a cinema's feed by convex/cinema.ts, never typed by hand.
  films: defineTable({
    key: v.string(), // 'cinestar:<movie id>'
    title: v.string(),
    genres: v.array(v.string()),
    moods: v.array(v.string()), // 'big' | 'laugh' | 'kids' (convex/lib/cinema.ts `moodsOf`)
    minutes: v.optional(v.number()), // the runtime, from the film's own page in the feed
    fsk: v.optional(v.number()),
    cast: v.optional(v.string()), // the first name the feed lists
    // The film's page (`/f/<id>`): set together once its own page in the feed was read; `people` [] = none listed.
    people: v.optional(v.array(v.string())), // the cast, first five
    director: v.optional(v.string()),
    year: v.optional(v.number()),
    country: v.optional(v.string()),
    // Its own text (the distributor's, '' when the feed has none) and that text's source, read once with `people`.
    about: v.optional(v.string()),
    aboutBy: v.optional(v.string()),
    week: v.optional(v.number()), // its week in the cinema: 1 = new, 0 = not started yet
    url: v.optional(v.string()), // the film's page at the cinema
    poster: v.optional(v.string()), // the feed's address
    posterId: v.optional(v.id('_storage')), // our copy, deleted with the film
    seenAt: v.number(), // the last read that listed it
  }).index('by_key', ['key']),
  showings: defineTable({
    key: v.string(), // 'cinestar:<showtime id>'
    cityId: v.id('cities'),
    placeId: v.id('places'),
    sourceId: v.id('sources'),
    filmId: v.id('films'),
    startsAt: v.number(),
    ov: v.boolean(), // in the original language
    ticketUrl: v.optional(v.string()),
    eventId: v.optional(v.id('events')), // made once someone put it in a plan (status 'showing')
  })
    .index('by_key', ['key'])
    .index('by_city_start', ['cityId', 'startsAt'])
    .index('by_place_start', ['placeId', 'startsAt'])
    .index('by_source_start', ['sourceId', 'startsAt'])
    .index('by_film', ['filmId']),

  deals: defineTable({
    binnedAt: v.optional(v.number()), // in the bin since then (convex/bin.ts): off every surface, back with "Wiederherstellen", gone for good after 30 days
    placeId: v.id('places'),
    title: v.string(),
    description: v.optional(v.string()),
    validWeekdays: v.array(v.number()), // 1 = Mon … 7 = Sun
    validFromTime: v.optional(v.string()), // "18:00", city local time
    validToTime: v.optional(v.string()),
    validFromDate: v.optional(v.number()),
    validToDate: v.optional(v.number()),
    // Limits (docs/tech/MANAGE.md "Redemption"): `perGuest` unset = once per night; `cap` unset = no total limit.
    perGuest: v.optional(v.object({ count: v.number(), period: v.union(v.literal('day'), v.literal('week'), v.literal('month'), v.literal('ever')) })),
    cap: v.optional(v.object({ count: v.number(), period: v.union(v.literal('day'), v.literal('week'), v.literal('month'), v.literal('ever')) })), // 'ever': a campaign's rounds at this place
    // Fixed terms staff can point at, plus the venue's own fine print.
    rules: v.optional(v.array(v.union(v.literal('perTable'), v.literal('notCombinable'), v.literal('reservation'), v.literal('dineIn')))),
    finePrint: v.optional(v.string()),
    ageMin: v.optional(v.number()), // 16 = beer, wine, sparkling wine; 18 = spirits; unset = no alcohol (docs/tech/AGE.md)
    titleAlcoholFree: v.optional(v.string()), // set = the deal has an alcohol-free variant
    status: v.union(v.literal('draft'), v.literal('active'), v.literal('paused')),
    resumeAt: v.optional(v.number()), // "Pause bis morgen": a paused deal switches itself back on then (manage.resumeDeal)
    // Venues define tiers freely (PRODUCT §3 P1); inline array instead of a deal_tier table.
    // price / regularPrice: euro cents, optional ("Pitcher 15 € statt 22 €").
    tiers: v.array(
      v.object({
        minGroupSize: v.number(),
        perk: v.string(),
        perkAlcoholFree: v.optional(v.string()), // tiers without it are left out of the variant
        condition: v.optional(v.string()), // "bei Kauf von 4 Cocktails": what the group has to buy for the perk
        price: v.optional(v.number()),
        regularPrice: v.optional(v.number()),
      }),
    ),
    review,
    reviewNote: v.optional(v.string()), // admin's reason for a rejection, shown to the venue
    announcedAt: v.optional(v.number()), // followers of the place were told once (convex/follows.ts)
    unseen: v.optional(v.literal(true)), // live at once (trusted venue) and no admin has looked yet: the inbox's `look` lane
    ...publishLater,
    // A round a brand pays for (docs/tech/CAMPAIGNS.md): made by joining a campaign, its terms are the campaign's and
    // the venue can't edit them. `brand` is the campaign's look, copied so a card needs no second read.
    campaignId: v.optional(v.id('campaigns')),
    brand: v.optional(brandLook),
    given: v.optional(v.number()), // a campaign's deal: its rounds that count, kept by convex/campaigns.ts `countRound`; unset = 0
    stockAt: v.optional(v.number()), // the goods are at the venue (the venue or an admin said so): the deal runs from then
    stockOutAt: v.optional(v.number()), // the venue reported the goods gone before its rounds were: the deal ended there
  })
    .index('by_campaign', ['campaignId'])
    .index('by_unseen', ['unseen'])
    .index('by_place_status', ['placeId', 'status'])
    .index('by_status', ['status'])
    .index('by_review', ['review']),

  // A brand pays for a round at the venues that join (docs/tech/CAMPAIGNS.md). One per brand and run; joining copies
  // it into a deal at the venue (`deals.campaignId`). Set up by admins only: without one, nothing changes for anyone.
  campaigns: defineTable({
    binnedAt: v.optional(v.number()), // in the bin since then (convex/bin.ts): off every surface, back with "Wiederherstellen", gone for good after 30 days
    brand: v.string(),
    line: v.optional(v.string()), // the brand's own sentence on the deal ("Die Runde geht auf uns.")
    color: v.string(), // '#RRGGBB': the deal's surface, `onColor` its text, `accent` the group-size mark
    onColor: v.string(),
    accent: v.string(),
    logoId: v.optional(v.id('_storage')),
    logoUrl: v.optional(v.string()),
    title: v.string(), // the deal's name
    minGroupSize: v.number(), // one tier: a round is a round
    perk: v.string(),
    perkAlcoholFree: v.optional(v.string()),
    ageMin: v.optional(v.number()), // 16 | 18, as on a deal
    validWeekdays: v.array(v.number()), // the nights a venue may pick from
    validFromTime: v.optional(v.string()),
    validToTime: v.optional(v.string()),
    validFromDate: v.number(),
    validToDate: v.number(),
    rounds: v.number(), // all venues together
    perPlace: v.number(), // a venue's share: its deal's cap, for good
    delivery: v.union(v.literal('brand'), v.literal('us')), // who brings the goods to the venue
    status: v.union(v.literal('draft'), v.literal('open'), v.literal('closed')), // 'open': venues can join
    reportToken: v.string(), // the brand's private link to its numbers
  })
    .index('by_status', ['status'])
    .index('by_token', ['reportToken']),

  // Group vote (docs/tech/SHARING.md). Options inline: 2–5 events, no plan_option table needed yet.
  // Deleted with their votes 90 days after their evening (`endsAt`; convex/plans.ts cleanup, GDPR minimisation).
  plans: defineTable({
    cityId: v.id('cities'),
    shareToken: v.string(),
    eventIds: v.array(v.id('events')),
    status: v.union(v.literal('open'), v.literal('locked')),
    creatorId: v.optional(v.id('users')),
    creatorGuest: v.optional(v.string()), // the device that made it: its planner without an account. Never leaves the server
    creatorName: v.optional(v.string()), // the planner's first name, shown on the vote page
    dealAge: v.optional(v.number()), // the planner's age, only when under 18: the plan shows deals the way they may see them
    crewNotifiedAt: v.optional(v.number()), // the planner's crew got its one push (convex/crew.ts)
    winnerId: v.optional(v.id('events')), // set when the planner fixes the plan (plans.lock): it never changes afterwards
    // Places as options (docs/tech/SHARING.md "Places in a plan"): a place has no time of its own, so the plan carries the evening.
    placeIds: v.optional(v.array(v.id('places'))), // eventIds + placeIds together are the 2–5 options
    at: v.optional(v.number()), // when the group would go; set whenever placeIds is not empty
    winnerPlaceId: v.optional(v.id('places')), // instead of winnerId when a place wins
    // A yes/no on one built evening (SHARING.md "One evening, yes or no"): its stops in order. The first stop is also
    // the plan's one option (in eventIds or placeIds), so votes, fixing and everything that reads a vote stay as they are.
    stops: v.optional(v.array(eveningStop)),
    endsAt: v.optional(v.number()), // the plan's evening (its last start), for cleanup; plans from before get it there
    // The manage link (SHARING.md "Manage link"): the hash of the one unused key, and the devices that came in by one.
    manageHashes: v.optional(v.array(v.string())),
    managers: v.optional(v.array(v.string())), // guest tokens; never leave the server
    // The short code (SHARING.md "Short code"): `/v/<code>` opens what `/v/<shareToken>` opens. Unique; plans from before get one on first need.
    code: v.optional(v.string()),
  })
    .index('by_token', ['shareToken'])
    .index('by_code', ['code'])
    .index('by_creator', ['creatorId'])
    .index('by_creator_guest', ['creatorGuest'])
    .index('by_ends', ['endsAt'])
    .index('by_city', ['cityId']), // recap.forOrganizer: the city's plans of the week

  // One row per guest and option they'd come to (several per plan); the guest can change them. guestToken never leaves the server.
  // A row without eventId and placeId = "Ich kann diesmal nicht": answered, comes to none (at most one per guest and plan, never beside picks).
  votes: defineTable({
    planId: v.id('plans'),
    eventId: v.optional(v.id('events')),
    placeId: v.optional(v.id('places')), // a place option; a row has an event, a place or neither, never both
    guestToken: v.string(),
    displayName: v.string(),
    userId: v.optional(v.id('users')), // set when the guest signs up (users.claimGuestVotes)
  })
    .index('by_plan_guest', ['planId', 'guestToken'])
    .index('by_guest', ['guestToken'])
    .index('by_user', ['userId']),

  // Einladungen (docs/tech/INVITATIONS.md): what a person starts themselves, shared by link like a plan. No account
  // needed: `hostGuest` is the device that made it. Deleted with its replies 90 days after its start (convex/gatherings.ts).
  gatherings: defineTable({
    cityId: v.id('cities'),
    shareToken: v.string(),
    title: v.string(),
    note: v.optional(v.string()),
    category: v.string(), // one of GATHER_CATEGORIES: the picture and colour
    startsAt: v.number(),
    endsAt: v.optional(v.number()),
    where: v.union(
      v.object({ kind: v.literal('place'), placeId: v.id('places') }),
      v.object({ kind: v.literal('spot'), label: v.string() }),
      // Private: only the host and guests who said yes read it. Unset two days after the start (ADDRESS_KEEP_MS).
      v.object({ kind: v.literal('home'), address: v.optional(v.string()) }),
    ),
    status: v.union(v.literal('open'), v.literal('cancelled')),
    hostId: v.optional(v.id('users')),
    hostGuest: v.optional(v.string()), // never leaves the server
    hostName: v.optional(v.string()),
    removed: v.optional(v.array(v.string())), // guest tokens (and their user ids) the host took out: they read no address and no names again
    // "In mitda zeigen": the host asked ('asked', waits in the admin inbox), we said yes ('public', Entdecken lists it) or no.
    publish: v.optional(v.union(v.literal('asked'), v.literal('public'), v.literal('declined'))),
    publishAskedAt: v.optional(v.number()),
    // What the host handed us with the request (lib/gathering.ts checkRequest). `contact` is ours alone and goes with the address.
    publishRequest: v.optional(
      v.object({
        district: v.optional(v.string()),
        maxGuests: v.number(),
        adultsOnly: v.boolean(),
        homeConsentAt: v.optional(v.number()),
        contact: v.optional(v.object({ name: v.string(), email: v.string(), phone: v.optional(v.string()) })),
      }),
    ),
    publishReply: v.optional(v.string()), // our reason when we say no, shown to the host
  })
    .index('by_token', ['shareToken'])
    .index('by_host', ['hostId'])
    .index('by_host_guest', ['hostGuest'])
    .index('by_starts', ['startsAt'])
    .index('by_publish', ['publish', 'startsAt'])
    .index('by_city_publish', ['cityId', 'publish', 'startsAt']),

  // One answer per guest and invitation; the guest can change it. guestToken never leaves the server.
  gatheringReplies: defineTable({
    gatheringId: v.id('gatherings'),
    guestToken: v.string(),
    displayName: v.string(),
    answer: v.union(v.literal('yes'), v.literal('maybe'), v.literal('no')),
    userId: v.optional(v.id('users')), // set when the guest signs up (users.claimGuestVotes)
  })
    .index('by_gathering_guest', ['gatheringId', 'guestToken'])
    .index('by_guest', ['guestToken'])
    .index('by_user', ['userId']),

  // Verlosungen (docs/tech/GIVEAWAYS.md): one pot per event, `count` of one thing. Rules: convex/lib/giveaway.ts.
  giveaways: defineTable({
    eventId: v.id('events'),
    organizerId: v.id('organizers'),
    prize: v.string(), // the thing in the plural: "Tickets"
    detail: v.optional(v.string()), // "Freier Eintritt am Freitag"
    plus: v.optional(v.string()), // what comes on top for winners: "Soundcheck um 18:00"
    extra: v.optional(v.string()), // what everyone else gets
    count: v.number(), // may grow, never shrink
    maxGroup: v.number(),
    ageMin: v.optional(v.number()),
    drawAt: v.number(),
    // 'review' waits for us. 'open', then 'drawn', then 'ended' (nobody moves up any more). 'off': stopped, or its event is.
    status: v.union(v.literal('review'), v.literal('rejected'), v.literal('open'), v.literal('drawn'), v.literal('ended'), v.literal('off')),
    note: v.optional(v.string()), // our reason for a no
    confirmBy: v.optional(v.number()), // until when the winners of the running wave say yes
    nextAt: v.optional(v.number()), // when `giveaways.tick` has something to do; unset = nothing any more
  })
    .index('by_event', ['eventId'])
    .index('by_status', ['status'])
    .index('by_next', ['nextAt']),

  // One entry: somebody alone or a group, who win together. Its people are `giveawayMembers`; it has no owner.
  giveawayEntries: defineTable({
    giveawayId: v.id('giveaways'),
    shareToken: v.string(),
    state: v.union(v.literal('in'), v.literal('won'), v.literal('set'), v.literal('out')), // set = confirmed, out = lost it again
  })
    .index('by_token', ['shareToken'])
    .index('by_giveaway_state', ['giveawayId', 'state']),

  giveawayMembers: defineTable({
    giveawayId: v.id('giveaways'),
    entryId: v.id('giveawayEntries'),
    userId: v.id('users'),
    deviceKey: v.string(), // salted hash (lib/device.ts): one phone, one person
    answer: v.optional(v.union(v.literal('yes'), v.literal('no'))), // a winner's
    arrivedAt: v.optional(v.number()), // let in at the door
  })
    .index('by_entry', ['entryId'])
    .index('by_giveaway_user', ['giveawayId', 'userId'])
    .index('by_giveaway_device', ['giveawayId', 'deviceKey'])
    .index('by_user', ['userId']),

  // The draw as it was: the order everything goes by, and how heavy the lot of each size was. Written once, never changed.
  giveawayDraws: defineTable({
    giveawayId: v.id('giveaways'),
    order: v.array(v.id('giveawayEntries')),
    weights: v.array(v.object({ size: v.number(), entries: v.number(), weight: v.number() })),
  }).index('by_giveaway', ['giveawayId']),

  // App users. Identities (email, Apple, Google) live in the auth components; we keep a display name and the setup
  // answers (docs/tech/AUTH.md "Setup"). isAdmin is set only by `npx convex run users:setAdmin` (docs/tech/MANAGE.md).
  users: defineTable({
    name: v.optional(v.string()),
    isAdmin: v.optional(v.boolean()),
    interests: v.optional(v.array(v.string())), // category keys
    allInterests: v.optional(v.boolean()), // "Mich holt alles raus": every category, also ones added later (interests is then empty)
    dropOptIn: v.optional(v.boolean()), // wants the Wochenend-Drop push
    mailOff: v.optional(v.array(v.union(v.literal('push'), v.literal('notice')))), // mails unsubscribed from (lib/mailOff.ts); unset = none
    pushOff: v.optional(v.array(v.string())), // the other kinds switched off in Einstellungen: 'plans' | 'places' | 'morning' | 'news' | 'tips' (lib/notify.ts); unset = all on
    lang: v.optional(v.union(v.literal('de'), v.literal('en'))), // the language the app shows on this account's devices; pushes and mails are written in it. Unset = German
    cityId: v.optional(v.id('cities')), // the region the app shows: whose Wochenend-Drop is pushed. Unset = the first region
    setupDoneAt: v.optional(v.number()),
    birthYear: v.optional(v.number()), // month + year only (docs/tech/AGE.md)
    birthMonth: v.optional(v.number()), // 1–12
    // The first birth date given, kept when the answer is removed: a later one must land in the same age pool, so an
    // adult can't step into the under-18 rounds (docs/tech/AGE.md). Support fixes real typos.
    birthLocked: v.optional(v.object({ year: v.number(), month: v.number() })),
    crewVisible: v.optional(v.boolean()), // false = my crew doesn't see what I save or vote for; unset = visible
    crewRemoved: v.optional(v.array(v.id('users'))), // people I took out of my crew: hidden from each other for good
    crewToken: v.optional(v.string()), // my crew link /c/<token> (convex/crew.ts `inviteLink`); made on first use
    crewSeen: v.optional(v.array(v.id('users'))), // crew members I was told about (`crew.seen`): "new in your crew" shows once per person
    // "Weniger davon" (docs/tech/RANKING.md, convex/less.ts): turned-down categories, muted places and series. Picks only; nothing is hidden.
    // `kinds` (1.64): the kinds of suggestion switched off (`LESS_KINDS` of lib/rank.ts: "others also liked", "similar to", …).
    less: v.optional(v.object({ categories: v.array(v.string()), places: v.array(v.id('places')), series: v.array(v.id('eventSeries')), kinds: v.optional(v.array(v.string())) })),
    bannedAt: v.optional(v.number()), // set by an admin ban (docs/tech/SECURITY.md); requireUser refuses the account
    banFull: v.optional(v.boolean()), // full ban: the app shows only src/app/blocked.tsx; unset = account functions only
    terms: v.optional(v.object({ version: v.string(), at: v.number() })), // the Nutzungsbedingungen this account agreed to (convex/lib/terms.ts); unset = the first version
    termsNotice: v.optional(termsNotice), // changed Nutzungsbedingungen: how and when this account was told (convex/legal.ts)
  })
    .index('by_admin', ['isAdmin'])
    .index('by_drop', ['dropOptIn']) // the Drop's push reads only who wants it (convex/drop.ts)
    .index('by_crew_token', ['crewToken']),

  // How an account signs in (docs/tech/AUTH.md "Linking"): one row per account and way in (Apple, Google, the sign-in
  // link), with the address that way proved (never an unverified one). The auth components keep no address for Apple and
  // Google and only a rate-limited lookup for the link's, so this is what result mails, the Konto row and linking read.
  // `emailKey` is the address in lower case and NFC, for the lookup (lib/signIns.ts).
  signIns: defineTable({ userId: v.id('users'), method: v.union(v.literal('apple'), v.literal('google'), v.literal('email')), email: v.optional(v.string()), emailKey: v.optional(v.string()) })
    .index('by_user', ['userId', 'method'])
    .index('by_email', ['emailKey']),

  // "Anmeldung hinzufügen" in Konto: the Apple or Google sign-in that carries this `state` (its hash) is added to
  // `userId` instead of making an account. Used once, gone after 10 minutes. `live` marks the one being redeemed.
  linkIntents: defineTable({ stateHash: v.string(), userId: v.id('users'), live: v.optional(v.boolean()) })
    .index('by_state', ['stateHash'])
    .index('by_live', ['live'])
    .index('by_user', ['userId']), // account deletion

  // --- Social (docs/tech/SOCIAL.md) ---

  // "Offene Runde": a group at an event that takes people in. `adult` is the host's age pool; only the same pool sees it.
  // Deleted a day after the event (convex/rounds.ts cleanup).
  rounds: defineTable({
    eventId: v.id('events'),
    hostId: v.id('users'),
    adult: v.boolean(),
    groupSize: v.number(), // people the host brings, host included
    spots: v.number(), // free seats offered
    startsAt: v.number(), // the event's start, copied for the cleanup index
    // Round v2 (2026-11-29). All optional: rounds from before have none and read as the defaults (lib/social.ts).
    tags: v.optional(v.array(v.string())), // ROUND_TAGS, up to 3: who we are
    crewOnly: v.optional(v.boolean()), // only the host's crew sees and joins it, until the host opens it for all
    meet: v.optional(v.string()), // MEET_SPOTS; unset = 'entrance'
    meetPlaceId: v.optional(v.id('places')), // meet = 'place': where we pre-drink
    meetLead: v.optional(v.number()), // MEET_LEADS: minutes before the event's start; unset = 15
    sign: v.optional(v.string()), // SIGNS: "Wir tragen was Gelbes"
    cityId: v.optional(v.id('cities')), // the event's city, for `around`; unset only on rounds from before 1.83
  })
    .index('by_event', ['eventId'])
    .index('by_host', ['hostId'])
    .index('by_start', ['startsAt'])
    .index('by_city_start', ['cityId', 'startsAt']),

  // A request to join a round. Declined or left = row deleted.
  roundMembers: defineTable({
    roundId: v.id('rounds'),
    userId: v.id('users'),
    status: v.union(v.literal('pending'), v.literal('accepted')),
  })
    .index('by_round_status', ['roundId', 'status'])
    .index('by_user', ['userId']),

  // A round member's latest quick message on the night ("Bin da", "10 Min später"): one row per person and round, no
  // free text, so it never becomes a chat. Deleted with the round.
  roundSays: defineTable({ roundId: v.id('rounds'), userId: v.id('users'), say: v.string(), at: v.number() })
    .index('by_round', ['roundId', 'userId'])
    .index('by_user', ['userId']),

  // A device showing a round's live surface (iOS Live Activity, Android ongoing notification), so status changes reach
  // it while the app is closed. Deleted with the round, on 'gone' answers, and when the device ends it.
  roundLive: defineTable({
    roundId: v.id('rounds'),
    userId: v.id('users'),
    platform: v.union(v.literal('ios'), v.literal('android')),
    pushToken: v.string(), // the device's push token, Expo's or apns:/fcm: (convex/lib/pushWire.ts; Android data messages; identifies the device)
    activityToken: v.optional(v.string()), // iOS: the Live Activity's APNs token
  })
    .index('by_round', ['roundId'])
    .index('by_user', ['userId']),

  // "Gerne wieder?" the morning after a round: one row per person and each other person who was in it. Both said yes
  // = crew (convex/crew.ts crewOf). Unanswered and "no" rows go after 14 days; a "yes" stays, it is the crew link.
  roundMates: defineTable({
    userId: v.id('users'),
    mateId: v.id('users'),
    eventId: v.id('events'),
    day: v.string(), // the night, as on visits
    wanted: v.optional(v.boolean()), // unset = not answered
  })
    .index('by_user_event', ['userId', 'eventId'])
    .index('by_pair', ['userId', 'mateId'])
    .index('by_mate', ['mateId'])
    .index('by_wanted', ['wanted']),

  // Crew by link or QR (convex/crew.ts `acceptInvite`): someone opened a person's crew link and said yes. One row per
  // direction, so `crewOf` reads one index. Removing (users.crewRemoved) stays stronger.
  crewLinks: defineTable({ userId: v.id('users'), mateId: v.id('users') }).index('by_user', ['userId', 'mateId']),

  // "Fragen" (convex/crew.ts `ask`): `userId` asked `mateId`, whom they shared `planId` with, into the crew. One row per
  // direction; both yes = `crewLinks`, and the row goes. 'no' is never shown to who asked; 'hidden': `userId` does not
  // want `mateId` offered. Rows go after a year.
  crewAsks: defineTable({
    userId: v.id('users'),
    mateId: v.id('users'),
    planId: v.id('plans'),
    state: v.union(v.literal('asked'), v.literal('no'), v.literal('hidden')),
  })
    .index('by_user', ['userId', 'mateId'])
    .index('by_mate', ['mateId', 'state']),

  // "Ich bin heute unterwegs" (convex/crew.ts): one row per person and night, with who of the crew said "Bin dabei".
  crewOut: defineTable({
    userId: v.id('users'),
    day: v.string(), // the night ('YYYY-MM-DD', 06:00 cut, Europe/Berlin)
    eventId: v.optional(v.id('events')),
    joined: v.array(v.id('users')),
  })
    .index('by_user_day', ['userId', 'day'])
    .index('by_day', ['day']),

  // "Bin daheim" (convex/home.ts, 2026-12-01): when someone said they got home, one row per person and night. Only the
  // time, never a place; gone after two days with the nights out (crew.cleanup).
  crewHome: defineTable({
    userId: v.id('users'),
    day: v.string(), // the night ('YYYY-MM-DD', 06:00 cut, Europe/Berlin), as crewOut
    at: v.number(),
  })
    .index('by_user_day', ['userId', 'day'])
    .index('by_day', ['day']),

  // What a place or organizer (`source`: its id) published in the last minutes and its followers have not heard yet:
  // one push for all of it (convex/follows.ts). Deleted when that push goes out.
  followNews: defineTable({
    source: v.string(),
    at: v.optional(v.number()), // when its push is due: an item that starts before then goes out at once
    items: v.array(v.object({ kind: v.union(v.literal('event'), v.literal('series'), v.literal('deal')), id: v.string(), title: v.string(), placeId: v.optional(v.id('places')), adult: v.optional(v.boolean()) })),
  }).index('by_source', ['source']),

  // "Folgen": a place or an organizer, exactly one of the two per row (convex/follows.ts).
  follows: defineTable({ userId: v.id('users'), placeId: v.optional(v.id('places')), organizerId: v.optional(v.id('organizers')) })
    .index('by_user', ['userId', 'placeId'])
    .index('by_place', ['placeId'])
    .index('by_user_organizer', ['userId', 'organizerId'])
    .index('by_organizer', ['organizerId']),

  // Saved events and places. Everyone's first list is "Gemerkt"; any list can be shared by its link (/l/<shareToken>).
  lists: defineTable({
    ownerId: v.id('users'),
    title: v.string(),
    shareToken: v.string(),
    items: v.array(v.object({ kind: v.union(v.literal('event'), v.literal('place')), id: v.string() })),
  })
    .index('by_owner', ['ownerId'])
    .index('by_token', ['shareToken']),

  // --- Venue dashboard (docs/tech/MANAGE.md) ---

  // A venue business; owns places, events and deals. Trusted (publishes without review) once approvedCount >= 3.
  organizers: defineTable({
    cityId: v.id('cities'),
    name: v.string(),
    contactName: v.string(),
    contact: v.string(), // phone or email, shown to admins only
    approvedCount: v.number(),
    status: v.union(v.literal('active'), v.literal('suspended')),
    isHouse: v.optional(v.boolean()), // "mitda Redaktion": owns curated content; its places stay claimable
    trusted: v.optional(v.boolean()), // read by nothing: a stored house account still has it, and a deploy fails on a field the schema does not know
    trust: v.optional(v.union(v.literal('new'), v.literal('trusted'), v.literal('partner'))), // docs/tech/ADMIN.md "Trust"; unset = the approvedCount rule
    stage: v.optional(v.string()), // its journey stage (lib/journey.ts) as the digest job last saw it
    stageAt: v.optional(v.number()), // … and since when: "stuck longest" in the admin's venue list
    note: v.optional(v.string()), // admins only
    awarenessApproved: v.optional(v.array(v.string())), // signals an admin approved on one of its events: later events need no new check
    terms: v.optional(v.object({ version: v.string(), at: v.number(), by: v.id('users') })), // the Partnerbedingungen an owner accepted (lib/terms.ts)
    // Changed Partnerbedingungen: how and when this venue was told (lib/terms.ts TermsNotice); the 30 days run from `at`.
    termsNotice: v.optional(termsNotice),
    // Tips to its people (convex/nudges.ts): what went out lately, and what somebody said "Nicht jetzt" to.
    nudges: v.optional(
      v.object({
        sent: v.array(v.object({ kind: v.union(v.literal('first'), v.literal('morning'), v.literal('near'), v.literal('repeat'), v.literal('sign')), at: v.number() })),
        rests: v.object({ repeat: v.optional(v.object({ times: v.number(), until: v.number() })), gap: v.optional(v.object({ times: v.number(), until: v.number() })) }),
      }),
    ),
  }).index('by_city', ['cityId']),

  memberships: defineTable({ userId: v.id('users'), organizerId: v.id('organizers'), role })
    // by user, then organizer: "is this user a member of that venue" is one indexed read (lib/access membershipOf)
    .index('by_user', ['userId', 'organizerId'])
    .index('by_organizer', ['organizerId']),

  // Single-use team invite link, valid 7 days; the row goes 30 days after that.
  invites: defineTable({
    token: v.string(),
    organizerId: v.id('organizers'),
    role,
    createdBy: v.id('users'),
    expiresAt: v.number(),
    usedBy: v.optional(v.id('users')),
    replaces: v.optional(v.id('memberships')), // who accepts takes this member's seat (team.adminInvite: they can't get into their account any more)
  })
    .index('by_token', ['token'])
    .index('by_organizer', ['organizerId'])
    .index('by_expires', ['expiresAt']), // the daily clean-up (convex/retention.ts)

  // "Join mitda" (new venue) and "Das ist mein Place" (claim an existing place). Reviewed by admins.
  requests: defineTable({
    kind: v.union(v.literal('join'), v.literal('claim')),
    userId: v.optional(v.id('users')), // unset: sent from the public form on /for-places, without an account
    email: v.optional(v.string()), // public form only: where the owner invite goes on approval
    cityId: v.id('cities'),
    placeId: v.optional(v.id('places')), // claim only
    venueName: v.string(),
    address: v.string(),
    contactName: v.string(),
    contact: v.string(),
    message: v.optional(v.string()),
    category: v.optional(v.string()), // join only: the kind of place (bar, club, …), becomes the new place's first category
    noPlace: v.optional(v.literal(true)), // join only: an organizer without a Place (a collective, a Fachschaft); approval creates none
    lat: v.optional(v.number()), // join only: where the picked address suggestion is, so the pin starts there
    lng: v.optional(v.number()),
    nudgedAt: v.optional(v.number()), // the requester asked for an answer (at most once a day): back to the top of the queue
    status: v.union(v.literal('pending'), v.literal('approved'), v.literal('rejected')),
    reviewedBy: v.optional(v.id('users')), // written by nothing: stored rows may still have it (who decided is in auditLog)
    reviewedAt: v.optional(v.number()),
    rejectReason: v.optional(v.string()),
    invited: v.optional(v.literal(true)), // approved, but the owner invite went to an address this account had not proven
  })
    .index('by_status', ['status'])
    .index('by_user', ['userId'])
    .index('by_user_status', ['userId', 'status']),

  // Repeating event. Real `events` rows are created 8 weeks ahead by a daily job (convex/series.ts).
  eventSeries: defineTable({
    binnedAt: v.optional(v.number()), // in the bin since then (convex/bin.ts): off every surface, back with "Wiederherstellen", gone for good after 30 days
    organizerId: v.id('organizers'),
    cityId: v.id('cities'),
    placeId: v.optional(v.id('places')),
    title: v.string(),
    categories: v.array(v.string()),
    setting,
    priceMin: v.optional(v.number()),
    priceMax: v.optional(v.number()),
    isFree: v.boolean(),
    ageMin: v.optional(v.number()),
    ageMax: v.optional(v.number()),
    ticketUrl: v.optional(v.string()),
    solo: v.optional(v.boolean()),
    ...descriptionFields,
    startTime: v.string(), // "19:30", city local time
    durationMin: v.optional(v.number()),
    freq: v.union(v.literal('weekly'), v.literal('biweekly'), v.literal('monthly')),
    weekday: v.number(), // 1 = Mon … 7 = Sun
    nth: v.optional(v.number()), // monthly: 1–4 = nth weekday of the month, -1 = last
    startsOn: v.string(), // 'YYYY-MM-DD', first possible date
    endsOn: v.optional(v.string()),
    skipDates: v.array(v.string()),
    status: v.union(v.literal('active'), v.literal('ended')),
    review,
    reviewNote: v.optional(v.string()), // admin's reason for a rejection, shown to the venue
    unseen: v.optional(v.literal(true)), // live at once (trusted venue) and no admin has looked yet: the inbox's `look` lane
    announcedAt: v.optional(v.number()), // followers were told once about the series, not per date (convex/follows.ts)
  })
    .index('by_unseen', ['unseen'])
    .index('by_organizer', ['organizerId'])
    .index('by_status', ['status'])
    .index('by_place', ['placeId']), // the bin's purge of a Place, and merges

  // Winning a Place before launch (convex/outreach.ts, docs/tech/OUTREACH.md): one row per Place we have looked at,
  // made when an admin first opens it. `code` is its page, mitda.de/claim/<code>: never changed, paper is out there.
  outreach: defineTable({
    placeId: v.id('places'),
    cityId: v.id('cities'),
    code: v.string(),
    anchor: v.optional(v.literal(true)), // one of the Places we visit in person first
    askedAt: v.optional(v.number()), // the last time we approached them
    channel: v.optional(v.union(v.literal('visit'), v.literal('post'), v.literal('reply'), v.literal('mail'))),
    email: v.optional(v.string()), // the address we write to (lower case): its conversation is the Place's mail (threads `by_email`)
    openedAt: v.optional(v.number()), // the page was first opened
    // The picture release (docs/tech/LEGAL.md "Bildfreigabe"). A later answer replaces the earlier one; the log keeps both.
    answer: v.optional(v.union(v.literal('yes'), v.literal('no'))),
    answeredAt: v.optional(v.number()),
    signer: v.optional(v.string()), // who said yes, as typed
    photographer: v.optional(v.string()), // whom to name, if they said so
    version: v.optional(v.number()), // the text the yes was given to (lib/outreach.ts RELEASE_VERSION)
    via: v.optional(v.union(v.literal('link'), v.literal('admin'))), // on the page, or typed in by an admin from a letter or a talk
    contact: v.optional(v.object({ person: v.optional(v.string()), note: v.optional(v.string()) })),
    log: v.optional(v.array(v.object({ at: v.number(), what: v.string(), by: v.optional(v.id('users')), note: v.optional(v.string()) }))),
  })
    .index('by_code', ['code'])
    .index('by_place', ['placeId'])
    .index('by_email', ['email'])
    .index('by_city', ['cityId']),

  // Who changed what. Written by every manage/admin mutation (convex/lib/access.ts `audit`).
  auditLog: defineTable({
    actorId: v.id('users'),
    asAdmin: v.boolean(), // true when an admin acted for the venue
    organizerId: v.optional(v.id('organizers')),
    action: v.string(), // e.g. 'event.create'
    target: v.optional(v.string()), // document id
    detail: v.optional(v.string()),
  })
    .index('by_organizer', ['organizerId'])
    .index('by_target', ['target']),

  // Push tokens, one row per device (convex/notify.ts): Expo's from builds before 1.69.2, apns:/fcm: after (convex/lib/pushWire.ts).
  // `channels`: the Android channels this build made (lib/notify.ts CHANNEL); a push names one only to a device that has it.
  pushTokens: defineTable({ userId: v.id('users'), token: v.string(), platform: v.string(), channels: v.optional(v.array(v.string())) })
    .index('by_user', ['userId'])
    .index('by_token', ['token']),

  // In-app activity ("Dein Event ist live"). Copy is built on the client from kind + detail.
  notifications: defineTable({
    userId: v.id('users'),
    organizerId: v.optional(v.id('organizers')),
    kind: v.string(), // see convex/lib/notify.ts
    target: v.optional(v.string()), // document id
    targetKind: v.optional(v.string()), // 'event' | 'deal' | 'series' | 'place' | 'request': which form opens it
    title: v.optional(v.string()), // name of the item it is about
    detail: v.optional(v.string()), // e.g. the rejection reason
    readAt: v.optional(v.number()),
  })
    .index('by_user', ['userId'])
    .index('by_user_read', ['userId', 'readAt']) // unread = readAt unset
    .index('by_user_organizer', ['userId', 'organizerId']),

  // A claimed, then activated group deal (docs/tech/MANAGE.md "Redemption"). The guest claims it anywhere (holds a spot
  // for CLAIM_MS), then activates it on their own phone in front of staff, at the venue. Only activated rows count.
  redemptions: defineTable({
    dealId: v.id('deals'),
    placeId: v.id('places'),
    organizerId: v.optional(v.id('organizers')),
    userId: v.optional(v.id('users')), // cleared with deviceKey after 90 days (redemptions.anonymize), unless the deal's limit is 'ever'
    groupSize: v.number(),
    perk: v.string(), // snapshot of the tier's perk as shown to the guest
    alcoholFree: v.boolean(),
    day: v.string(), // the city-local night ('YYYY-MM-DD', 06:00 cut) it was claimed in, for the limits
    condition: v.optional(v.string()), // snapshot of the tier's condition
    claimedUntil: v.optional(v.number()), // unset on rows from before claims (they count as activated)
    activatedAt: v.optional(v.number()),
    showUntil: v.optional(v.number()), // the live "show this to staff" screen runs until then; set on activation
    deviceKey: v.optional(v.string()), // convex/lib/device.ts hash of the claiming phone: the per-guest limit also holds per device
    locationFlag: v.optional(v.string()), // a weak location signal at activation (convex/lib/redeem.ts locationVerdict); staff see it
    trial: v.optional(v.literal(true)), // the venue's own team (or an admin) tried the flow: never counted (lib/redeem.ts `counted`)
    // "Stimmt nicht" (lib/redeem.ts `Dispute`): the venue objected; not counted unless we answered `counts: true`.
    dispute: v.optional(
      v.object({ reason: v.union(v.literal('absent'), v.literal('fewer'), v.literal('twice')), at: v.number(), open: v.optional(v.literal(true)), counts: v.optional(v.boolean()) }),
    ),
    dealTitle: v.optional(v.string()), // only once its deal is gone for good (lib/binKinds/events.ts `purgeDeal`)
  })
    .index('by_dispute', ['dispute.open']) // the admin inbox
    .index('by_deal_day', ['dealId', 'day'])
    .index('by_deal_device_day', ['dealId', 'deviceKey', 'day'])
    .index('by_user_deal_day', ['userId', 'dealId', 'day'])
    .index('by_user_place_day', ['userId', 'placeId', 'day']) // the deal blocker
    .index('by_device_place_day', ['deviceKey', 'placeId', 'day'])
    .index('by_place', ['placeId']) // the bin's purge of a Place (convex/lib/binKinds/places.ts)
    .index('by_organizer', ['organizerId'])
    .index('by_user', ['userId'])
    .index('by_activated', ['activatedAt']) // fraud alerts (convex/alerts.ts): activations in a time window
    .index('by_organizer_show', ['organizerId', 'showUntil']), // staff's live list: activations still on a guest's screen

  // A venue's month, fixed (convex/recap.ts `freeze`, docs/tech/MANAGE.md "The frozen month"): what a fee would rest on.
  // Written once, never changed or deleted, not by a purge and not after 3 years. Nothing about a guest.
  statements: defineTable({
    organizerId: v.id('organizers'),
    month: v.string(), // 'YYYY-MM'
    venue: v.string(),
    timezone: v.string(),
    several: v.boolean(),
    groups: v.number(),
    people: v.number(),
    rows: v.array(
      v.object({
        at: v.number(),
        day: v.string(),
        place: v.string(),
        deal: v.union(v.string(), v.null()),
        tier: v.union(v.string(), v.null()),
        groupSize: v.number(),
        perk: v.string(),
        trial: v.boolean(),
        struck: v.boolean(),
      }),
    ),
  }).index('by_organizer_month', ['organizerId', 'month']),

  // The legal texts' versions after the first (docs/tech/LEGAL.md "Changing a text"). A published one is never changed or
  // deleted; one draft per text. `version`: the day it starts, so the index sorts them.
  legalTexts: defineTable({
    doc: legalDoc,
    status: v.union(v.literal('draft'), v.literal('published')),
    version: v.string(),
    text: v.string(), // lib/terms.ts blocksOf
    de: v.string(), // what changed
    en: v.string(),
    gistDe: v.string(), // "Kurz gesagt" on top of the page, a point a line (lib/legalGist.ts)
    gistEn: v.string(),
    sections: v.array(v.string()), // the headings of what changed
    publishedAt: v.optional(v.number()),
  }).index('by_doc', ['doc', 'status', 'version']),

  // Wording an agent suggests for a legal text (docs/tech/LEGAL.md "Suggestions"). Offered in the admin's editor, never
  // online by itself. Written only by `legal:propose`, which checks it fits the newest version.
  legalProposals: defineTable({
    doc: legalDoc,
    title: v.string(), // unique per text
    why: v.string(), // for the admin: why, and by when it must be online
    edits: v.array(v.object({ from: v.string(), to: v.string() })), // lib/legalProposals.ts apply
  }).index('by_doc', ['doc']),

  // Announcements (docs/tech/ANNOUNCEMENTS.md): the poster card at the top of Entdecken (guests) and of "Heute" (venues).
  // On show while published and between startsAt and endsAt; the push goes out once, at startsAt (convex/announcements.ts).
  announcements: defineTable({
    binnedAt: v.optional(v.number()), // in the bin since then (convex/bin.ts): off every surface, back with "Wiederherstellen", gone for good after 30 days
    audience: v.union(v.literal('guests'), v.literal('venues')),
    cityId: v.optional(v.id('cities')), // unset = every region
    minVersion: v.optional(v.string()), // only builds from this version on (news about a feature older ones lack)
    belowVersion: v.optional(v.string()), // only builds older than this version ("Zeit für ein Update")
    account: v.optional(v.union(v.literal('yes'), v.literal('no'))), // guests only: who has an account, or who has none; unset = everyone
    art: v.string(), // lib/announce.ts ART
    title: v.string(),
    body: v.optional(v.string()),
    button: v.optional(v.string()),
    url: v.optional(v.string()), // a path inside the app or an https page; comes with `button`
    // `to`: what it counts down to. `after`: the texts from zero until endsAt.
    countdown: v.optional(
      v.object({
        to: v.number(),
        style: v.union(v.literal('number'), v.literal('sticker')),
        after: v.optional(v.object({ title: v.string(), body: v.optional(v.string()), button: v.optional(v.string()), url: v.optional(v.string()) })),
      }),
    ),
    // The model's English (lib/announce.ts `checkEn`). `of`: the German it was made from; it shows only while that still matches.
    en: v.optional(
      v.object({
        title: v.string(),
        body: v.optional(v.string()),
        button: v.optional(v.string()),
        after: v.optional(v.object({ title: v.string(), body: v.optional(v.string()), button: v.optional(v.string()) })),
        of: v.string(),
        ai: v.optional(v.boolean()), // as the model wrote it, nobody changed it
      }),
    ),
    startsAt: v.number(),
    endsAt: v.number(),
    closable: v.boolean(), // false: a notice, no × on the card
    push: v.boolean(),
    pushedAt: v.optional(v.number()), // the push went out: never again
    status: v.union(v.literal('draft'), v.literal('published')),
  }).index('by_status', ['status', 'endsAt']),

  // Wochenend-Drop: a weekly curated list (PRODUCT.md P4). Published by a cron at publishAt.
  drops: defineTable({
    binnedAt: v.optional(v.number()), // in the bin since then (convex/bin.ts): off every surface, back with "Wiederherstellen", gone for good after 30 days
    cityId: v.id('cities'),
    title: v.string(),
    intro: v.optional(v.string()),
    items: v.array(v.object({ kind: v.union(v.literal('event'), v.literal('place')), id: v.string(), blurb: v.string() })),
    // The English of title, intro and the blurbs (in the items' order), written by the model after a save or by an
    // admin (docs/tech/DESCRIPTIONS.md decision 4). `of`: the German it was made from; it shows only while that still matches.
    en: v.optional(v.object({ title: v.string(), intro: v.optional(v.string()), blurbs: v.array(v.string()), of: v.string(), ai: v.optional(v.boolean()) })), // ai: as the model wrote it
    // English fields an admin wrote before there was a translation to lay them over (`of`: for which German); merged when it arrives.
    enOwn: v.optional(v.object({ title: v.optional(v.string()), intro: v.optional(v.string()), blurbs: v.optional(v.array(v.union(v.string(), v.null()))), of: v.string() })),
    publishAt: v.number(),
    status: v.union(v.literal('draft'), v.literal('scheduled'), v.literal('published')),
  }).index('by_city_status', ['cityId', 'status', 'publishAt']),

  // --- Curated lists (docs/tech/GUIDES.md) ---

  // Who writes a list: the house ("mitda Redaktion", `house`) or a local with a face and a public profile (/by/<slug>).
  authors: defineTable({
    binnedAt: v.optional(v.number()), // in the bin since then (convex/bin.ts): off every surface, back with "Wiederherstellen", gone for good after 30 days
    cityId: v.id('cities'),
    slug: v.string(),
    name: v.string(),
    role: v.string(), // "Barkeeperin auf dem Brühl"
    bio: v.optional(v.string()),
    imageId: v.optional(v.id('_storage')),
    link: v.optional(v.string()), // one link of their own (Instagram, a site)
    house: v.optional(v.boolean()),
  })
    .index('by_slug', ['slug'])
    .index('by_city', ['cityId']),
  // A list ("Bei Regen"): places and events in the author's order, each with the one sentence why. Public at /lists/<slug>.
  guides: defineTable({
    binnedAt: v.optional(v.number()), // in the bin since then (convex/bin.ts): off every surface, back with "Wiederherstellen", gone for good after 30 days
    cityId: v.id('cities'),
    slug: v.string(),
    title: v.string(),
    intro: v.optional(v.string()),
    authorId: v.id('authors'),
    items: v.array(v.object({ kind: v.union(v.literal('event'), v.literal('place')), id: v.string(), why: v.optional(v.string()) })),
    status: v.union(v.literal('draft'), v.literal('published')),
    checkedAt: v.number(), // "Zuletzt geprüft": set on publish and by the editor's "Geprüft"
  })
    .index('by_slug', ['slug'])
    .index('by_city_status', ['cityId', 'status'])
    .index('by_author', ['authorId']),
  // A list put together from our data, waiting for a yes or no (convex/guideIdeas.ts, docs/tech/GUIDES.md "Suggestions").
  // `key`: its theme; a decided row stays, so the theme is not proposed again. `items.out`: taken out by an admin.
  guideIdeas: defineTable({
    cityId: v.id('cities'),
    key: v.string(),
    title: v.string(),
    intro: v.string(),
    reason: v.string(),
    items: v.array(v.object({ kind: v.union(v.literal('event'), v.literal('place')), id: v.string(), fact: v.optional(v.string()), from: v.union(v.literal('place'), v.literal('us'), v.literal('map'), v.literal('web')), out: v.optional(v.literal(true)) })),
    status: v.union(v.literal('open'), v.literal('taken'), v.literal('dismissed')),
    guideId: v.optional(v.id('guides')), // the draft it became
  })
    .index('by_city', ['cityId', 'status'])
    .index('by_guide', ['guideId']),
  // "Testpublikum" (convex/audience.ts, docs/tech/RANKING.md "Test audience"): what the model said about the six top
  // fives, one row per region, replaced each time. `ids`: the rows a line is about; it is not shown over others.
  audienceRuns: defineTable({
    cityId: v.id('cities'),
    at: v.number(), // the evening as of when
    change: v.optional(v.object({ what: v.string(), more: v.boolean() })),
    lines: v.array(
      v.object({
        who: v.string(),
        after: v.boolean(),
        ids: v.array(v.string()),
        fits: v.boolean(),
        line: v.string(),
        marks: v.array(v.string()),
        part: v.union(v.literal('time'), v.literal('title'), v.literal('line')),
        verdict: v.optional(v.union(v.literal('better'), v.literal('same'), v.literal('worse'))),
      }),
    ),
  }).index('by_city', ['cityId']),

  // Hourly forecast per city from Bright Sky / DWD (convex/weather.ts, docs/tech/WEATHER.md). Replaced whole every hour.
  weatherForecast: defineTable({
    cityId: v.id('cities'),
    hour: v.number(), // start of the hour, epoch ms
    temp: v.number(), // °C
    precipProbability: v.union(v.number(), v.null()), // %
    gust: v.union(v.number(), v.null()), // km/h
    condition: v.union(v.string(), v.null()),
    icon: v.optional(v.union(v.string(), v.null())), // Bright Sky's sky of the hour ('cloudy', 'rain', …): the feed's weather word
    alert: v.boolean(), // a DWD warning (moderate or worse) is active in this hour
    fetchedAt: v.number(),
  }).index('by_city_hour', ['cityId', 'hour']),

  // Opens of a detail page per item per UTC day (docs/tech/HYPE.md): a counter, no person. Deleted after five weeks.
  opens: defineTable({ item: v.string(), day: v.number(), count: v.number() })
    .index('by_item_day', ['item', 'day'])
    .index('by_day', ['day']),

  // "Presse & Posts" (docs/tech/LINKS.md): an article or an Instagram/TikTok post about an event, a place or the city.
  // The preview (title, source, picture) is read once from the page's Open Graph tags by convex/links.ts, no API key.
  // Created = _creationTime. At most one of placeId / eventId; neither = about the city (admins only).
  links: defineTable({
    binnedAt: v.optional(v.number()), // in the bin since then (convex/bin.ts): off every surface, back with "Wiederherstellen", gone for good after 30 days
    cityId: v.id('cities'),
    url: v.string(),
    platform: v.union(v.literal('instagram'), v.literal('tiktok'), v.literal('web')),
    pending: v.optional(v.boolean()), // the preview is still being read; hidden from guests until then
    title: v.optional(v.string()), // read from the page (headline or caption); unset = the client says "Post"/"Video"/"Artikel"
    customTitle: v.optional(v.string()), // the editor's own words, win over `title`
    source: v.string(), // '@handle', the site's name, else its host
    imageUrl: v.optional(v.string()), // the page's preview picture; never sent to clients, copied by convex/mirror.ts
    imageCopyId: v.optional(v.id('_storage')),
    imageHidden: v.optional(v.boolean()),
    placeId: v.optional(v.id('places')),
    eventId: v.optional(v.id('events')),
    inFeed: v.optional(v.boolean()), // admins: shown in the "Aus Chemnitz" rail of Entdecken
  })
    .index('by_place', ['placeId'])
    .index('by_event', ['eventId'])
    .index('by_city_feed', ['cityId', 'inFeed'])
    .index('by_city_item', ['cityId', 'placeId', 'eventId']), // links.forEditor: the city's own links (neither id set)

  // "Stimmt was nicht?" (docs/tech/LEGAL.md#reports). Created = _creationTime. Closed reports go after 6 months.
  reports: defineTable({
    kind: v.union(v.literal('event'), v.literal('place'), v.literal('round'), v.literal('gathering')),
    targetId: v.string(), // the round's or invitation's id for 'round' / 'gathering' (both go: `context` keeps what it was)
    aboutId: v.optional(v.id('users')), // 'round': the person reported; 'gathering': the host, when signed in
    context: v.optional(v.string()), // 'round': "Event · Tag · Runde von Lena"; 'gathering': "Titel · Tag · von Lena · „Text“"; written when reported
    reason: v.string(), // convex/lib/report.ts REASONS; 'illegal' = DSA notice
    note: v.optional(v.string()),
    email: v.optional(v.string()), // DSA notices only; cleared when the report is closed
    name: v.optional(v.string()), // DSA notices only (Art. 16(2)(c)), optional; cleared with the email
    goodFaith: v.optional(v.boolean()), // DSA notices: sent from a form that carries the good-faith statement (Art. 16(2)(d))
    userId: v.optional(v.id('users')), // reporter, if signed in; cleared on account deletion
    organizerId: v.optional(v.id('organizers')), // the venue of the item when it was reported (forOrganizer); unset for rounds
    status: v.union(v.literal('open'), v.literal('done')),
    resolvedBy: v.optional(v.id('users')), // written by nothing: a stored report still has it (who closed it is in auditLog)
    resolvedAt: v.optional(v.number()),
  })
    .index('by_status', ['status', 'resolvedAt'])
    .index('by_user', ['userId'])
    .index('by_about', ['aboutId']) // account deletion (users.ts)
    .index('by_organizer_status', ['organizerId', 'status']),

  // Devices an account was used on (docs/tech/SECURITY.md). key = salted hash of the install id (convex/lib/device.ts),
  // never the raw id. One row per device and account, so many accounts on one device show up.
  devices: defineTable({
    key: v.string(),
    userId: v.id('users'),
    platform: v.string(),
    lastSeen: v.number(),
    attested: v.optional(v.boolean()), // App Attest / Play Integrity passed for this device (convex/attest.ts)
    attestedAt: v.optional(v.number()), // when it last passed; re-attested after 30 days
  })
    .index('by_user', ['userId'])
    .index('by_key_user', ['key', 'userId']),

  // One-time attestation nonces (convex/attest.ts): one open per user, gone once used or replaced.
  attestChallenges: defineTable({
    nonce: v.string(),
    userId: v.id('users'),
    key: v.string(), // device key (convex/lib/device.ts)
    platform: v.string(), // 'ios' | 'android'
    expiresAt: v.number(),
  })
    .index('by_nonce', ['nonce'])
    .index('by_user', ['userId']),

  // Bans (docs/tech/SECURITY.md). value: a user id, a device key, or a salted hash of an email / OAuth identity.
  bans: defineTable({
    kind: v.union(v.literal('user'), v.literal('device'), v.literal('email'), v.literal('identity')),
    value: v.string(),
    reason: v.string(),
    by: v.optional(v.id('users')), // admin; unset = spread automatically from another ban
    full: v.optional(v.boolean()), // device: the whole app is blocked on it; email: no sign-in link
    at: v.number(),
  })
    .index('by_value', ['value'])
    .index('by_reason', ['reason']), // lifting a ban finds the rows it spread to (lib/bans.ts spreadFrom)

  // Security signals for the admin alerts (convex/alerts.ts). Write them from a mutation that does NOT throw afterwards,
  // or the insert is rolled back with it. Kept 90 days.
  securityEvents: defineTable({
    kind: v.string(), // e.g. 'location.mocked', 'location.suspect', 'attest.failed', 'ban.evaded'
    userId: v.optional(v.id('users')),
    deviceKey: v.optional(v.string()),
    placeId: v.optional(v.id('places')),
    detail: v.optional(v.string()),
    at: v.number(),
  })
    .index('by_at', ['at'])
    .index('by_user', ['userId']), // account deletion (users.ts)

  // Fixed-window counters. key = purpose + salted IP hash (+ plan), never a raw IP.
  // `until`: the end of its window, from when on it can go (convex/retention.ts); unset on rows from before 1.137.1.
  rateLimits: defineTable({ key: v.string(), windowStart: v.number(), count: v.number(), until: v.optional(v.number()) })
    .index('by_key', ['key'])
    .index('by_until', ['until', 'windowStart']),

  // The typed alternative to the emailed sign-in link (convex/email.ts, docs/tech/AUTH.md). One row per address, the newest
  // code; `token` is that link's code, handed back for the right digits. Deleted on use, after MAX_TRIES or after 10 minutes.
  loginCodes: defineTable({ email: v.string(), code: v.string(), token: v.string(), tries: v.number(), expiresAt: v.number() }).index(
    'by_email',
    ['email'],
  ),

  // The launch waitlist from the start page (convex/waitlist.ts, docs/tech/SITE.md "Before launch"). Double opt-in: a row
  // without `confirmedAt` is deleted after 48 hours. `token` is the confirm and leave link's; one mail at launch, then gone.
  // `lang`: the page's when they signed up, for the launch mail; unset = German.
  waitlist: defineTable({ email: v.string(), token: v.string(), confirmedAt: v.optional(v.number()), lang: v.optional(v.union(v.literal('de'), v.literal('en'))) })
    .index('by_email', ['email'])
    .index('by_token', ['token'])
    .index('by_confirmed', ['confirmedAt']),
  // One row once an admin released the launch mail (when: _creationTime). From then on the hourly job empties the waitlist.
  waitlistLaunch: defineTable({ by: v.id('users') }),

  // Anonymous day counters (convex/funnel.ts): the vote page's funnel and the feed's pick counts (docs/tech/CONVERSION.md).
  // How often a step happened per day (YYYY-MM-DD, UTC). No token, no user, no item, no IP.
  funnel: defineTable({ day: v.string(), step: v.string(), count: v.number() }).index('by_day_step', ['day', 'step']),
  // One card the feed showed and whether it was opened (convex/learn.ts, docs/tech/RANKING.md "Learning"). Anonymous:
  // `key` is made up by the app per card and session, no user, no device. `x`: the factors of rank() that said something.
  // Gone after 90 days (convex/retention.ts).
  outcomes: defineTable({
    key: v.string(),
    opened: v.boolean(),
    pos: v.number(),
    isPlace: v.boolean(),
    item: v.optional(v.string()), // places only: which one, for "hardly shown yet"
    cat: v.string(),
    part: v.string(),
    x: v.record(v.string(), v.number()),
  }).index('by_key', ['key']),
  // What the daily fit learned from them: one row, replaced each time. Unset `weights` = the guessed ones still hold.
  learned: defineTable({
    at: v.number(),
    rows: v.number(),
    opened: v.number(),
    scale: v.optional(v.number()),
    weights: v.optional(v.record(v.string(), v.number())),
    hours: v.record(v.string(), v.number()),
    rare: v.array(v.string()),
  }),
  // A place's description as a vector (convex/embed.ts). Its own table: the feed never reads it. `hash`: of the text it was made from.
  placeVectors: defineTable({ placeId: v.id('places'), hash: v.string(), vector: v.array(v.float64()) }).index('by_place', ['placeId']),

  // The background jobs' last success and error (convex/jobs.ts, docs/tech/ERRORS.md "Jobs"). `toldAt`: admins heard that it stands still.
  jobRuns: defineTable({ name: v.string(), okAt: v.number(), error: v.optional(v.string()), toldAt: v.optional(v.number()) }).index('by_name', ['name']),
  // A run of the model's judge that is at work (convex/judge.ts `alone`), so no second one pays for the same. key: 'waiting'
  // or 'places'. A run that died is over once `until` has passed. `again`: one came meanwhile (true: someone waits for it).
  judging: defineTable({ key: v.string(), until: v.number(), again: v.optional(v.boolean()) }).index('by_key', ['key']),
  // One row: how far the backend's function log was read for errors (convex/serverErrors.ts).
  errorLog: defineTable({ cursor: v.number() }),
  // Searches that found nothing (convex/search.ts `missed`): the words and how often per week (its Monday, YYYY-MM-DD).
  // No user, no device, no IP, no time of day.
  searchMisses: defineTable({ cityId: v.id('cities'), week: v.string(), text: v.string(), count: v.number() })
    .index('by_city_week_text', ['cityId', 'week', 'text'])
    .index('by_week', ['week']),

  // Scans of a Place's printed sign (convex/scans.ts, docs/tech/MANAGE.md "The sign"): how often per day (YYYY-MM-DD, UTC)
  // and sign (door or table). No user, no device, no IP, no time of day.
  signScans: defineTable({ placeId: v.id('places'), source: v.union(v.literal('door'), v.literal('table')), day: v.string(), count: v.number() }).index('by_place_day', ['placeId', 'day']),

  // Views of a Place's link page and taps on its rows (convex/placePage.ts): how often per day (YYYY-MM-DD, UTC) and
  // kind (lib/placePage.ts HIT_KINDS). No user, no device, no IP, no time of day.
  pageHits: defineTable({ placeId: v.id('places'), what: v.string(), day: v.string(), count: v.number() }).index('by_place_day', ['placeId', 'day']),

  // One row per app install, signed in or not (convex/pulse.ts, docs/tech/NUMBERS.md): when it was first and last open,
  // for the active and returning counts. key = its own salted hash of the install id, not the one in `devices`, so the two can't be joined. No user, no IP:
  // `account` only says whether someone was signed in on the last beat. Deleted after 90 days unseen.
  installs: defineTable({
    key: v.string(),
    platform: v.union(v.literal('ios'), v.literal('android'), v.literal('web')),
    version: v.string(),
    city: v.optional(v.string()), // slug of the city the app showed, only a known one
    account: v.boolean(),
    accountDay: v.optional(v.string()), // the last UTC day it counted as active with an account
    firstSeen: v.number(),
    lastSeen: v.number(),
  })
    .index('by_key', ['key'])
    .index('by_last_seen', ['lastSeen']),

  // Night reminder "Wie komm ich heim?" (docs/tech/TRANSIT.md "Night reminder (server)"). Works for guests: owned by the
  // device's push token. `home` rounded to ~100 m, no name or address. Deleted when stopped or 3 h after the night.
  homeReminders: defineTable({
    pushToken: v.string(),
    platform: v.union(v.literal('ios'), v.literal('android')),
    from: v.object({ lat: v.number(), lng: v.number() }),
    home: v.object({ lat: v.number(), lng: v.number() }),
    after: v.number(), // event end (or opt-in time)
    at: v.optional(v.number()), // the moment to leave from, when the reminder is for a chosen one ("Zum Ende", a picked time); unset on older builds' rows
    title: v.string(),
    target: v.string(), // app path, e.g. /e/<id>
    answer: homeAnswerV,
    checkedAt: v.number(),
    done: v.array(v.string()), // lib/reminder.ts Step
    reminded: v.boolean(), // the planned "time to go" push went out
    changed: v.boolean(), // the answer changed at some check tonight
    was: v.optional(v.number()), // the departure before the last change, for the live surface's struck time
    activityToken: v.optional(v.string()), // iOS Live Activity push token
    jobId: v.optional(v.id('_scheduled_functions')), // next check
    cleanupJobId: v.optional(v.id('_scheduled_functions')),
    userId: v.optional(v.id('users')), // the device's account when it was set, for "Heute was los" (convex/hype.ts); unset on old rows and guests
  })
    .index('by_token', ['pushToken'])
    .index('by_target', ['target']) // an event's reminders, when it moves or is cancelled (convex/homeReminders.ts)
    .index('by_user', ['userId']), // account deletion takes the account off the row (convex/users.ts)

  // "Wie war's?" (docs/tech/VISITS.md): where someone probably was on a night, and what they said about it the morning
  // after. One row per person, thing and night; it names the place and the series itself, so it stands without the
  // plan, round or reminder it came from. Deleted with the account and after 3 years (convex/visits.ts).
  visits: defineTable({
    userId: v.id('users'),
    eventId: v.optional(v.id('events')), // unset = the place itself (a deal redeemed there, a plan that went to it)
    placeId: v.optional(v.id('places')), // the place, or the event's place
    seriesId: v.optional(v.id('eventSeries')), // the event's series: later dates show the crew line
    day: v.string(), // the city-local night ('YYYY-MM-DD', 06:00 cut), as on redemptions
    hint: hintV, // the strongest sign that they were there (convex/lib/visits.ts HINTS)
    rating: v.optional(ratingV), // unset = not answered yet
  })
    .index('by_user_day', ['userId', 'day'])
    .index('by_day', ['day']),

  // "Überrasch mich" evenings someone saved or shared (docs/tech/SURPRISE_ME.md "Saving and sharing"): /a/<shareToken>,
  // public like a vote link. Stops are references with the times the engine gave; rows are read fresh on every view.
  // Deleted a day after the last stop (convex/evenings.ts cleanup).
  evenings: defineTable({
    cityId: v.id('cities'),
    shareToken: v.string(),
    creatorId: v.optional(v.id('users')),
    creatorGuest: v.optional(v.string()), // the device that saved it; never leaves the server
    creatorName: v.optional(v.string()),
    stops: v.array(eveningStop),
    endsAt: v.number(), // the last stop's end, for cleanup
  })
    .index('by_token', ['shareToken'])
    .index('by_creator', ['creatorId'])
    .index('by_creator_guest', ['creatorGuest'])
    .index('by_ends', ['endsAt']),

  // Routed walking minutes between nearby places (MOTIS one-to-many on OSM paths, convex/walks.ts), one row per place.
  // The evening engine reads them instead of straight-line estimates; missing pairs fall back to the estimate.
  walks: defineTable({
    cityId: v.id('cities'),
    placeId: v.id('places'),
    near: v.array(v.object({ id: v.id('places'), min: v.number() })),
    at: v.number(), // when it was computed
  })
    .index('by_city', ['cityId'])
    .index('by_place', ['placeId']),

  // --- Finder (docs/tech/FINDS.md) ---

  // Where new events and places come from: a venue's or the city's page or iCal feed ('web'), or OpenStreetMap ('osm').
  // Read hourly (OSM daily) by convex/finder.ts.
  sources: defineTable({
    binnedAt: v.optional(v.number()), // in the bin since then (convex/bin.ts): off every surface, back with "Wiederherstellen", gone for good after 30 days
    cityId: v.id('cities'),
    kind: v.union(v.literal('web'), v.literal('osm'), v.literal('maps')), // maps: Google Maps (convex/maps.ts)
    name: v.string(), // "Weltecho": shown in the queue, and the `source` of the events it finds
    url: v.optional(v.string()), // web only
    placeId: v.optional(v.id('places')), // a venue's own calendar: every event of it happens here
    categories: v.array(v.string()), // what its events are; set on every new one
    active: v.boolean(),
    auto: v.boolean(), // an admin's switch: complete new events go live without review (finds.setAuto)
    hash: v.optional(v.string()), // of the page text the model last read: an unchanged page is not read again
    checkedAt: v.optional(v.number()),
    okAt: v.optional(v.number()), // the last read that worked
    fails: v.number(), // failed reads in a row
    error: v.optional(v.string()), // a code the admin screen explains: 'http 403', 'unreachable', 'ai 429', 'no key', 'no events', …; 'ai cap' and 'ai off' come without `fails`: it only waits
    errorDetail: v.optional(v.string()), // the error's own words beside the code: the Maps browser's message, the search it broke on
    // What a read is doing right now, for the Quellen tile (finder.ts `working`): 'read', Maps' 'search' (name: the word),
    // 'later' before its panels (name: their start, at: then), 'panels' between two place panels, 'panel' and 'photos' (name: the place). `at`: its last step; an old one is a read that died.
    work: v.optional(
      v.object({ step: v.string(), name: v.optional(v.string()), done: v.optional(v.number()), total: v.optional(v.number()), failed: v.optional(v.number()), at: v.number() }),
    ),
    report: v.optional(mapsReport), // Google Maps only: what the last read brought (convex/maps.ts)
    later: v.optional(v.number()), // events of the last good read further out than the window (`AHEAD` in finder.ts): they come when nearer
    nextAt: v.optional(v.number()), // the start of the first of them: once it is in the window the page is read again, changed or not
    dropped: v.optional(v.number()), // events of the last good read the model reported but the page did not back
    count: v.optional(v.number()), // events (places) on the last good read
    reader: v.optional(v.string()), // 'ical' | 'jsonld' | 'llm' | 'osm' | 'maps': how the last good read went
    siteImage: v.optional(v.string()), // the page's own preview picture at the last good read: the site's, never an event's
    discountDay: v.optional(v.number()), // a cinema feed's Kinotag, 1 = Monday … 7 = Sunday (convex/cinema.ts)
    // The site's new events page, found after its old one broke (convex/repair.ts): waits for an admin's yes, and counts only
    // while the source still fails at `was` (lib/repair.ts `openRepair`). `repairAt`: the last search. `repaired`: the last one taken over.
    repair: v.optional(repair),
    repairAt: v.optional(v.number()),
    repaired: v.optional(v.object({ was: v.string(), now: v.string(), by: v.id('users'), at: v.number() })),
    // How often admins had to correct what it found, since `since` (convex/lib/findStats.ts): live = approved or published
    // on its own, fixed = of those, corrected; fields: 'time' corrected, '+age' filled in, per event.
    stats: v.optional(
      v.object({
        since: v.number(),
        live: v.number(),
        fixed: v.number(),
        fields: v.record(v.string(), v.number()),
        misread: v.number(),
        discarded: v.number(),
      }),
    ),
  })
    .index('by_city', ['cityId'])
    .index('by_active', ['active'])
    .index('by_place', ['placeId']), // a cinema's Kinotag (convex/cinema.ts)

  // One row per thing a source lists (sourceId + key), tied to our entry for it: the memory that keeps a source from
  // creating the same event twice. `ask` set = a question in the admin queue. Rows without a source are "Doppelt?"
  // questions about two entries saved by hand.
  finds: defineTable({
    cityId: v.id('cities'),
    sourceId: v.optional(v.id('sources')),
    key: v.optional(v.string()), // the source's own handle for it
    eventId: v.optional(v.id('events')), // our entry; unset while "Doppelt?" is open for a source's event
    placeId: v.optional(v.id('places')),
    otherEventId: v.optional(v.id('events')), // 'duplicate': the entry it may be the same as
    otherPlaceId: v.optional(v.id('places')),
    fact: v.optional(fact), // what the source said last
    settled: v.optional(fact), // what it said when we last applied it or an admin last answered: asked again only when it says something new
    spot: v.optional(spot), // OSM places
    fix: v.optional(v.object(spotFix)), // 'new': what an admin corrected on the card; the place is made with it
    site: v.optional(foundSite), // 'new': what its website says
    note: v.optional(placeNote), // taken in with a note
    seenAt: v.number(), // when the source last listed it
    // new: a place OSM has and we don't. change: the source says something else than we show. gone: the source no
    // longer lists it. duplicate: it may be the same as `other…`.
    ask: v.optional(v.union(v.literal('new'), v.literal('change'), v.literal('gone'), v.literal('duplicate'))),
    askedAt: v.optional(v.number()),
    quiet: v.optional(v.boolean()), // answered with "no": not asked again
    checkedAt: v.optional(v.number()), // a place OSM brought: an admin looked at what was found (finds.checkPlace)
    autoAt: v.optional(v.number()), // published or corrected without review, last at (finds.autoLog)
    autoWhat: v.optional(v.string()), // 'new', or the fields that were corrected
    edits: v.optional(v.array(v.string())), // what admins changed of the event it brought ('time', '+age': lib/findStats.ts)
    counted: v.optional(v.union(v.literal('review'), v.literal('auto'), v.literal('no'))), // in its source's `stats`: how it went
    // The model's word on it (convex/judge.ts): the gate, 'duplicate': one thing or two, and a category it was not sure of.
    gate: v.optional(gate),
    twin: v.optional(twin),
    fit: v.optional(fit),
    outAt: v.optional(v.number()), // a found place the model left out (`quiet` then), going by what the admins refuse: listed at its source, to take back (finds.askAgain)
    category: v.optional(guess), // open until a person set the event's categories (`origins`)
    unsortedAt: v.optional(v.number()), // went live unseen with such a category: its start, for the inbox (judge.unsorted)
  })
    .index('by_source_key', ['sourceId', 'key'])
    .index('by_open', ['sourceId', 'placeId', 'quiet', 'fit.at']) // judge.placesTodo: found places not ours and not answered, by when the model last looked
    .index('by_source_seen', ['sourceId', 'seenAt']) // finds.markGone: what a read did not list
    .index('by_ask', ['ask', 'askedAt'])
    .index('by_event', ['eventId'])
    .index('by_place', ['placeId'])
    .index('by_auto', ['autoAt'])
    .index('by_unsorted', ['unsortedAt'])
    .index('by_note', ['note.by', 'note.at'])
    .index('by_out', ['sourceId', 'outAt'])
    .index('by_renamed', ['sourceId', 'fit.name'])
    .index('by_doubt', ['sourceId', 'gate.doubt']),
  // Apple's public sign-in keys (one row), so the native Apple sign-in mutation can check tokens without fetching (convex/auth.ts).
  appleKeys: defineTable({ keys: v.array(v.any()), fetchedAt: v.number() }),
  // The same for Google's keys (Android's account sheet), and the nonces its ID tokens must carry: handed out by
  // `auth.startGoogleNative` (the hash is kept), used once, gone after 10 minutes.
  googleKeys: defineTable({ keys: v.array(v.any()), fetchedAt: v.number() }),
  googleNonces: defineTable({ hash: v.string() }).index('by_hash', ['hash']),

  // --- Admin area v3 (docs/tech/ADMIN.md) ---

  // "Wer hat's gerade": an admin has an inbox card open. key = '<lane>:<id>'; over once `until` has passed.
  adminClaims: defineTable({ key: v.string(), userId: v.id('users'), until: v.number() }).index('by_key', ['key']),

  // One conversation per venue; a requester who is not a venue yet has one per request (it moves to the venue on approval);
  // anyone else who mails us has one per address.
  threads: defineTable({
    organizerId: v.optional(v.id('organizers')),
    requestId: v.optional(v.id('requests')),
    email: v.optional(v.string()), // neither venue nor requester: someone who wrote to our contact address (lowercase)
    token: v.string(), // the reply address: t-<token>@REPLY_DOMAIN
    lastAt: v.number(),
    lastFrom: v.union(v.literal('admin'), v.literal('venue'), v.literal('system')),
    adminUnread: v.number(), // messages from the venue no admin has opened; > 0 = the inbox's `message` lane
    venueUnread: v.number(),
  })
    .index('by_organizer', ['organizerId'])
    .index('by_request', ['requestId'])
    .index('by_email', ['email'])
    .index('by_token', ['token'])
    .index('by_admin_unread', ['adminUnread', 'lastAt'])
    .index('by_last', ['lastAt']), // threads.adminList: newest message first

  messages: defineTable({
    threadId: v.id('threads'),
    from: v.union(v.literal('admin'), v.literal('venue'), v.literal('system')), // system: "Trust level changed", "Request approved"
    userId: v.optional(v.id('users')), // the author; unset for system lines and for mail from an unknown address
    via: v.union(v.literal('app'), v.literal('mail')),
    body: v.string(), // what is shown; for mail: the reply without its quoted text
    raw: v.optional(v.string()), // mail only: the whole text, in case the cut was wrong
    // Mail only: its attachments, copied into our storage (convex/inbound.ts `attachments`).
    attachments: v.optional(v.array(v.object({ storageId: v.id('_storage'), name: v.string(), type: v.string(), size: v.number() }))),
    // The item a message is about (returned with a reason, asked about): opens its form.
    about: v.optional(v.object({ kind: v.string(), id: v.string(), title: v.string() })),
    subject: v.optional(v.string()), // a mail's subject (the letter card's title); ours only when we wrote first (threads.adminStart)
    sender: v.optional(v.string()), // mail only: the address it came from (admins see it)
    rich: v.optional(richBlocks), // mail only: its formatting (lib/mailHtml.ts), beside `body`
    choices: v.optional(v.array(v.string())), // ours only: answers the venue can tap ("Ja, gerne!"), shown while it is the last message
    plain: v.optional(v.boolean()), // ours only: mailed as a plain letter with a signature, not the branded poster (lib/mail.ts)
  })
    .index('by_thread', ['threadId'])
    .index('by_user', ['userId']), // account deletion takes the author off (convex/users.ts)

  // Mail that reached REPLY_DOMAIN. `emailId` (Resend's) is the dedupe key. 'new' = body not fetched yet; 'posted' = in its
  // thread; 'skipped' = auto-reply or bounce; 'unmatched' = no thread or an unknown sender: the inbox's `mail` lane.
  // Gone 30 days after it came in, 'unmatched' after 180 (convex/retention.ts): what was said stands in the conversation.
  inboundMail: defineTable({
    emailId: v.string(),
    status: v.union(v.literal('new'), v.literal('posted'), v.literal('skipped'), v.literal('unmatched'), v.literal('dismissed')),
    from: v.string(),
    to: v.array(v.string()),
    subject: v.optional(v.string()),
    threadId: v.optional(v.id('threads')),
    reason: v.optional(v.string()),
    text: v.optional(v.string()), // unmatched only: the cut text, so an admin can file it
    tries: v.optional(v.number()), // how often a fetch that died was started again (inbound.ts `retryStuck`)
  })
    .index('by_email', ['emailId'])
    .index('by_thread', ['threadId']) // goes with its conversation (threads.ts `removeThread`)
    .index('by_status', ['status']),

  // What became of a mail we sent (convex/mails.ts, docs/tech/MAIL.md "What became of a mail"); gone after 30 days
  // (convex/retention.ts). `to` in lower case. `mailId`: the sender's. `open`: an admin should look and has not.
  mails: defineTable({
    kind: vMailKind,
    to: v.string(),
    state: vMailState,
    stateAt: v.number(),
    mailId: v.optional(v.string()),
    messageId: v.optional(v.id('messages')), // our message in a conversation that it carried
    reason: v.optional(v.string()), // in the sender's words
    soft: v.optional(v.literal(true)), // a bounce that may pass (a full mailbox)
    open: v.optional(v.literal(true)),
    fixed: v.optional(v.union(v.literal('again'), v.literal('free'))), // an admin sent it once more, or had its address unblocked
  })
    .index('by_open', ['open', 'stateAt'])
    .index('by_state', ['state'])
    .index('by_to', ['to'])
    .index('by_message', ['messageId']),
  // Mails the sender has not taken yet, so one that fails can be sent again: gone the moment it is taken or looked at,
  // after 30 days at the latest. `args`: those of `email.out`. Never a sign-in code.
  mailOutbox: defineTable({ mail: v.id('mails'), args: v.any() }).index('by_mail', ['mail']),
  dmarcReports: defineTable(dmarcReport)
    .index('by_report', ['reportId', 'org'])
    .index('by_to', ['to']),

  // An admin's canned texts. `return`: reasons for "Zurückgeben"; `message`: anything else. Placeholders {venue}, {title}.
  savedReplies: defineTable({ title: v.string(), body: v.string(), kind: v.union(v.literal('return'), v.literal('message')), binnedAt: v.optional(v.number()) }),

  // Flags (docs/tech/FLAGS.md): one rule per flag key of convex/lib/flags.ts. No row = the build's default. Changes go to auditLog ('flag.set').
  flags: defineTable({ key: v.string(), rule: flagRuleV, updatedBy: v.id('users'), updatedAt: v.number() }).index('by_key', ['key']),
  // Flips planned for later (FLAGS.md §8), applied by the minute cron; gone once applied or cancelled.
  flagSchedules: defineTable({ key: v.string(), at: v.number(), rule: flagRuleV, by: v.id('users') })
    .index('by_at', ['at'])
    .index('by_key', ['key', 'at']),

  // --- The model: its bill, its memory, its rules (docs/tech/AI.md, convex/ai.ts) ---

  // What the asks of one day (YYYY-MM-DD, the city's), task and model came to, spread over a few rows (`shard`) so asks
  // side by side do not wait for each other. `cost` in micro-dollars. `up`: of `asks`, those one tier up after a failed answer.
  aiDays: defineTable({
    day: v.string(),
    task: v.string(), // a key of ROUTES (convex/lib/reader.ts), a string: a task that is gone keeps its days
    model: v.string(),
    shard: v.number(),
    asks: v.number(),
    up: v.number(),
    input: v.number(),
    output: v.number(),
    cacheRead: v.number(),
    cacheWrite: v.number(),
    cost: v.number(),
    outcomes: v.record(v.string(), v.number()), // 'ok' | 'refusal' | 'max_tokens' | 'unreadable' | '429' … | 'error'
  })
    .index('by_day', ['day', 'task', 'model', 'shard'])
    .index('by_task', ['task', 'day']),
  // One row, or none (convex/lib/aiCost.ts DEFAULTS). `cap`: micro-dollars a day; `off`: the tasks switched off.
  // `optIn`: the tasks of `OPT_IN` (lib/aiCost.ts) an admin turned on; without it they are off, whatever `off` says.
  aiSettings: defineTable({ on: v.boolean(), cap: v.number(), off: v.array(v.string()), optIn: v.optional(v.array(v.string())) }),
  // Jobs whose asks are out in a batch (convex/batch.ts): `run` is called again with `args` when the answers are there, or
  // when they take too long. `tape`: a file with what the job read and was told so far, gone with the row. `hold`: what
  // its asks may cost, in micro-dollars, for the cap. `since`: its first batch; `at`: its last step.
  aiJobs: defineTable({
    key: v.string(), // what it is about ('read:<source>'): one row at a time
    run: v.string(),
    args: v.any(),
    tape: v.id('_storage'),
    hold: v.number(),
    state: v.union(v.literal('sending'), v.literal('waiting'), v.literal('running')),
    batchId: v.optional(v.string()),
    since: v.number(),
    at: v.number(),
    tries: v.number(), // runs that died after the answers were there
  }).index('by_key', ['key']),
  // Public texts and pictures the model is to look at or has flagged (convex/moderation.ts, docs/tech/AI.md "Moderation").
  // A row lives only until a person has decided or the thing is gone: `look.marks` are someone's words.
  moderations: defineTable({
    kind: v.union(v.literal('gathering'), v.literal('event'), v.literal('series'), v.literal('deal'), v.literal('place')),
    targetId: v.string(),
    part: v.union(v.literal('text'), v.literal('picture')),
    of: v.string(), // which version: the text's hash, the picture's file or link. Another one now = this row says nothing
    waiting: v.optional(v.literal(true)), // not looked at yet (a Place's; an invitation without a row waits by itself)
    look: v.optional(look),
  })
    .index('by_target', ['targetId', 'part'])
    .index('by_waiting', ['waiting']),
  // "Lohnt sich das?" (convex/worth.ts): the model's word on what someone sent us and waits for a person. Kept only
  // while it waits and its words are those it was judged on (`of`, the hash of what was sent); gone with the decision.
  worths: defineTable({
    kind: v.union(v.literal('gathering'), v.literal('event'), v.literal('series'), v.literal('deal'), v.literal('request')),
    targetId: v.string(),
    of: v.string(),
    verdict: gate,
  }).index('by_target', ['targetId']),
  // One decision of a person about something the machine said (convex/lib/note.ts): `fields` holds both answers side by
  // side; the same, or none = left as it was. Gone after a year (convex/retention.ts). Nothing about guests.
  aiCorrections: defineTable({
    task: v.string(), // `Topic` in convex/lib/memory.ts
    sourceId: v.optional(v.id('sources')),
    placeId: v.optional(v.id('places')),
    target: v.optional(v.string()), // what it was about: a later decision about the same joins this row
    title: v.string(),
    fields: v.array(v.object({ field: v.string(), was: v.string(), now: v.string() })),
    changed: v.boolean(),
    note: v.optional(v.string()), // the admin's own words ("keine Krimi-Dinner")
    by: v.id('users'),
    at: v.number(),
    learned: v.optional(v.boolean()), // the weekly rules have seen it
  })
    .index('by_target', ['target', 'task'])
    .index('by_task', ['task', 'at'])
    .index('by_changed', ['task', 'changed', 'at'])
    .index('by_source', ['sourceId', 'changed', 'at'])
    .index('by_place', ['placeId', 'changed', 'at'])
    .index('by_at', ['at']),
  // One sentence the model follows, learned from corrections (`from`) or written by an admin. No source, Place or
  // category = everywhere. `by`: who wrote or changed it; nothing learned touches it then. `deleted`: kept, so it is not learned again.
  aiRules: defineTable({
    binnedAt: v.optional(v.number()), // in the bin since then (convex/bin.ts): off every surface, back with "Wiederherstellen", gone for good after 30 days
    task: v.string(),
    text: v.string(),
    on: v.boolean(),
    sourceId: v.optional(v.id('sources')),
    placeId: v.optional(v.id('places')),
    category: v.optional(v.string()),
    field: v.optional(v.string()), // what most of its corrections were about, for its icon
    from: v.array(v.id('aiCorrections')),
    by: v.optional(v.id('users')),
    deleted: v.optional(v.boolean()),
    // Task 'profile' only ("So kennen wir dich", convex/profile.ts): which thing about the Place it is ('voice:knapp',
    // 'quiet:2', 'word:kneipenquiz>quizabend'). `deleted`: its people threw the line out, so it is neither shown nor learned again.
    key: v.optional(v.string()),
  })
    .index('by_source', ['sourceId'])
    .index('by_task', ['task'])
    .index('by_place', ['placeId']),
  // A Place's page being drafted from its website or Instagram (convex/draftPage.ts): one per Place, gone once taken over.
  placeDrafts: defineTable({
    placeId: v.id('places'),
    by: v.id('users'),
    source: v.object({ url: v.string(), label: v.string(), handle: v.optional(v.string()) }), // the last one named
    at: v.number(), // when that read began; an older read's answers no longer count
    reading: v.optional(v.string()), // the page it reads right now ("bar-ostwind.de/kontakt"); unset = done
    error: v.optional(v.string()),
    settled: v.array(v.string()), // facts looked for, found or not (lib/draftPage.ts DRAFT_FACTS)
    from: v.record(v.string(), v.string()), // fact -> the page it was read from
    opened: v.array(v.string()), // facts its people confirmed or changed
    was: v.record(v.string(), v.string()), // the machine's value of a changed one, as text, for the memory
    hours: v.optional(hours),
    categories: v.optional(v.array(v.string())),
    ...siteFields,
    description: v.optional(v.string()),
    pictures: v.optional(v.array(v.string())), // of its own website, best first
    picture: v.optional(v.string()), // the one picked
    events: v.optional(v.array(v.object({ title: v.string(), startsAt: v.number(), weekly: v.optional(v.literal(true)) }))), // what its programme lists next, to look at
    eventsUrl: v.optional(v.string()), // becomes the Place's source
    noEvents: v.optional(v.literal(true)), // left out by its people
  }).index('by_place', ['placeId']),
  // The texts to post for one event (convex/posts.ts). `hash`: of the event's facts and what we know about the Place;
  // another one = written anew. `texts`: per chips ('', 'k', 'l', 'kl'). `used`: how it went out last.
  postTexts: defineTable({
    eventId: v.id('events'),
    placeId: v.optional(v.id('places')),
    hash: v.string(),
    texts: v.record(v.string(), v.object({ post: v.string(), story: v.string(), whatsapp: v.string() })),
    used: v.optional(v.object({ short: v.boolean(), story: v.optional(v.string()), at: v.number() })), // `story`: the sentence on the sticker
  })
    .index('by_event', ['eventId'])
    .index('by_place', ['placeId']),
  // What a Place answered to a deal tip (convex/dealTip.ts): taken, "Der Tag passt nicht", "Der Deal passt nicht". `size`:
  // the smallest group the deal was saved with.
  dealTips: defineTable({
    placeId: v.id('places'),
    weekday: v.number(), // 1 = Mon … 7 = Sun
    deal: v.string(), // a deal's id, or the key of a template
    answer: v.union(v.literal('taken'), v.literal('day'), v.literal('deal')),
    size: v.optional(v.number()),
    by: v.id('users'),
  }).index('by_place', ['placeId']),
  // What the model wrote into a form that is not saved yet, to compare with what is saved (convex/lib/note.ts `wrote`). Gone after a day.
  aiWritten: defineTable({ by: v.id('users'), task: v.string(), title: v.string(), text: v.string(), /** hours: the words they were read from */ of: v.optional(v.string()) }).index('by_user', ['by', 'task', 'title']),

  // Our own update server (convex/updates.ts, docs/tech/RELEASE.md §3). The newest row per channel, platform and native
  // code is what builds get. `manifest`: the JSON they download; null = a roll-back to the bundle inside the build.
  // `copyOf`: a roll-back sends an older update out again under a new id; `rolledBack`: never sent out again.
  appUpdates: defineTable({
    channel: v.string(),
    platform: v.string(),
    runtimeVersion: v.string(),
    manifest: v.union(v.string(), v.null()),
    message: v.string(),
    copyOf: v.optional(v.id('appUpdates')),
    rolledBack: v.optional(v.boolean()),
  })
    .index('by_target', ['channel', 'platform', 'runtimeVersion'])
    .index('by_channel', ['channel', 'platform']),
  // Every bundle and asset a kept update names, once per content hash, so the next update uploads only what changed.
  appUpdateFiles: defineTable({ hash: v.string(), storageId: v.id('_storage') }).index('by_hash', ['hash']),
  // One-time links to the database dashboard and the browser sessions they open (convex/database.ts); each goes when it runs out.
  databaseKeys: defineTable({
    hash: v.string(), // salted: the token itself is never stored
    kind: v.union(v.literal('link'), v.literal('session')),
    userId: v.id('users'),
    expiresAt: v.number(),
  }).index('by_hash', ['hash']),
  // The bin (convex/bin.ts, docs/tech/BIN.md): what an admin or a Place's team deleted. The thing itself stays where it is,
  // with `binnedAt` and taken off every surface; `save` holds the fields that took it off, to put back on "Wiederherstellen".
  // `children`: what went with it (a Place's events, series and deals). The daily job deletes it all for good at `purgeAt`.
  bin: defineTable({
    kind: v.string(), // convex/lib/bin.ts BinKindName
    itemId: v.string(),
    title: v.string(),
    organizerId: v.optional(v.id('organizers')), // whose team sees it in its own bin; admins see every row
    by: v.id('users'),
    purgeAt: v.number(),
    save: v.any(), // field: value before; null = was unset
    children: v.optional(v.array(v.object({ kind: v.string(), itemId: v.string(), save: v.any() }))),
  })
    .index('by_item', ['itemId'])
    .index('by_purge', ['purgeAt'])
    .index('by_organizer', ['organizerId']),
  // What the bin deleted for good (convex/purge.ts, docs/tech/BIN.md "The sweep"): its ids wait here until the sweep took
  // them out of every array and unindexed field (`swept`). A Place's row stays after that as its tombstone: a place
  // source that lists it again (Google Maps, OpenStreetMap) does not bring it back as new (convex/maps.ts, convex/finder.ts).
  purged: defineTable({
    kind: v.string(), // 'place' | 'event' | 'series' | 'deal'
    itemId: v.string(),
    name: v.string(),
    cityId: v.optional(v.id('cities')),
    lat: v.optional(v.number()), // Places only
    lng: v.optional(v.number()),
    swept: v.optional(v.literal(true)),
  })
    .index('by_swept', ['swept'])
    .index('by_city_kind', ['cityId', 'kind']),
});
