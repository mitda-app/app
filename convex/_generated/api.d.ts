/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as adminContent from "../adminContent.js";
import type * as adminSearch from "../adminSearch.js";
import type * as again from "../again.js";
import type * as alerts from "../alerts.js";
import type * as announcements from "../announcements.js";
import type * as apns from "../apns.js";
import type * as attest from "../attest.js";
import type * as attestNode from "../attestNode.js";
import type * as auth from "../auth.js";
import type * as awareness from "../awareness.js";
import type * as betaApk from "../betaApk.js";
import type * as card from "../card.js";
import type * as changes from "../changes.js";
import type * as cities from "../cities.js";
import type * as compat from "../compat.js";
import type * as crew from "../crew.js";
import type * as crons from "../crons.js";
import type * as descriptions from "../descriptions.js";
import type * as devices from "../devices.js";
import type * as digest from "../digest.js";
import type * as doorSign from "../doorSign.js";
import type * as drop from "../drop.js";
import type * as email from "../email.js";
import type * as evenings from "../evenings.js";
import type * as events from "../events.js";
import type * as facts from "../facts.js";
import type * as feed from "../feed.js";
import type * as feedback from "../feedback.js";
import type * as finder from "../finder.js";
import type * as finds from "../finds.js";
import type * as flags from "../flags.js";
import type * as follows from "../follows.js";
import type * as funnel from "../funnel.js";
import type * as gatherings from "../gatherings.js";
import type * as guides from "../guides.js";
import type * as home from "../home.js";
import type * as homeReminders from "../homeReminders.js";
import type * as hours from "../hours.js";
import type * as http from "../http.js";
import type * as hype from "../hype.js";
import type * as inbound from "../inbound.js";
import type * as inbox from "../inbox.js";
import type * as less from "../less.js";
import type * as lib_access from "../lib/access.js";
import type * as lib_address from "../lib/address.js";
import type * as lib_again from "../lib/again.js";
import type * as lib_age from "../lib/age.js";
import type * as lib_alerts from "../lib/alerts.js";
import type * as lib_announce from "../lib/announce.js";
import type * as lib_appleToken from "../lib/appleToken.js";
import type * as lib_attest from "../lib/attest.js";
import type * as lib_authReturn from "../lib/authReturn.js";
import type * as lib_awareness from "../lib/awareness.js";
import type * as lib_bans from "../lib/bans.js";
import type * as lib_cache from "../lib/cache.js";
import type * as lib_card from "../lib/card.js";
import type * as lib_changes from "../lib/changes.js";
import type * as lib_city from "../lib/city.js";
import type * as lib_compat from "../lib/compat.js";
import type * as lib_deals from "../lib/deals.js";
import type * as lib_describe from "../lib/describe.js";
import type * as lib_description from "../lib/description.js";
import type * as lib_device from "../lib/device.js";
import type * as lib_digest from "../lib/digest.js";
import type * as lib_disposable from "../lib/disposable.js";
import type * as lib_drop from "../lib/drop.js";
import type * as lib_env from "../lib/env.js";
import type * as lib_euro from "../lib/euro.js";
import type * as lib_evening from "../lib/evening.js";
import type * as lib_extract from "../lib/extract.js";
import type * as lib_facts from "../lib/facts.js";
import type * as lib_feed from "../lib/feed.js";
import type * as lib_feedback from "../lib/feedback.js";
import type * as lib_fetchChecked from "../lib/fetchChecked.js";
import type * as lib_findStats from "../lib/findStats.js";
import type * as lib_flags from "../lib/flags.js";
import type * as lib_gathering from "../lib/gathering.js";
import type * as lib_googleToken from "../lib/googleToken.js";
import type * as lib_guides from "../lib/guides.js";
import type * as lib_holidays from "../lib/holidays.js";
import type * as lib_hours from "../lib/hours.js";
import type * as lib_hype from "../lib/hype.js";
import type * as lib_images from "../lib/images.js";
import type * as lib_inbox from "../lib/inbox.js";
import type * as lib_instagram from "../lib/instagram.js";
import type * as lib_items from "../lib/items.js";
import type * as lib_journey from "../lib/journey.js";
import type * as lib_links from "../lib/links.js";
import type * as lib_live from "../lib/live.js";
import type * as lib_loginCode from "../lib/loginCode.js";
import type * as lib_longRun from "../lib/longRun.js";
import type * as lib_mail from "../lib/mail.js";
import type * as lib_mailHtml from "../lib/mailHtml.js";
import type * as lib_manage from "../lib/manage.js";
import type * as lib_match from "../lib/match.js";
import type * as lib_names from "../lib/names.js";
import type * as lib_notify from "../lib/notify.js";
import type * as lib_osmHours from "../lib/osmHours.js";
import type * as lib_perk from "../lib/perk.js";
import type * as lib_picks from "../lib/picks.js";
import type * as lib_placeGaps from "../lib/placeGaps.js";
import type * as lib_placePage from "../lib/placePage.js";
import type * as lib_plan from "../lib/plan.js";
import type * as lib_program from "../lib/program.js";
import type * as lib_pulse from "../lib/pulse.js";
import type * as lib_pushKinds from "../lib/pushKinds.js";
import type * as lib_rank from "../lib/rank.js";
import type * as lib_rateLimit from "../lib/rateLimit.js";
import type * as lib_reader from "../lib/reader.js";
import type * as lib_recap from "../lib/recap.js";
import type * as lib_recapCsv from "../lib/recapCsv.js";
import type * as lib_redeem from "../lib/redeem.js";
import type * as lib_reminder from "../lib/reminder.js";
import type * as lib_reply from "../lib/reply.js";
import type * as lib_report from "../lib/report.js";
import type * as lib_requests from "../lib/requests.js";
import type * as lib_roles from "../lib/roles.js";
import type * as lib_roundLive from "../lib/roundLive.js";
import type * as lib_scans from "../lib/scans.js";
import type * as lib_search from "../lib/search.js";
import type * as lib_security from "../lib/security.js";
import type * as lib_send from "../lib/send.js";
import type * as lib_series from "../lib/series.js";
import type * as lib_sign from "../lib/sign.js";
import type * as lib_signIns from "../lib/signIns.js";
import type * as lib_social from "../lib/social.js";
import type * as lib_span from "../lib/span.js";
import type * as lib_stock from "../lib/stock.js";
import type * as lib_story from "../lib/story.js";
import type * as lib_subtitle from "../lib/subtitle.js";
import type * as lib_surprise from "../lib/surprise.js";
import type * as lib_taste from "../lib/taste.js";
import type * as lib_team from "../lib/team.js";
import type * as lib_terms from "../lib/terms.js";
import type * as lib_thread from "../lib/thread.js";
import type * as lib_time from "../lib/time.js";
import type * as lib_token from "../lib/token.js";
import type * as lib_town from "../lib/town.js";
import type * as lib_transit from "../lib/transit.js";
import type * as lib_trust from "../lib/trust.js";
import type * as lib_visits from "../lib/visits.js";
import type * as lib_waitlist from "../lib/waitlist.js";
import type * as lib_walks from "../lib/walks.js";
import type * as lib_weather from "../lib/weather.js";
import type * as links from "../links.js";
import type * as lists from "../lists.js";
import type * as live from "../live.js";
import type * as manage from "../manage.js";
import type * as map from "../map.js";
import type * as merge from "../merge.js";
import type * as mirror from "../mirror.js";
import type * as myData from "../myData.js";
import type * as notify from "../notify.js";
import type * as placePage from "../placePage.js";
import type * as places from "../places.js";
import type * as plans from "../plans.js";
import type * as program from "../program.js";
import type * as pulse from "../pulse.js";
import type * as recap from "../recap.js";
import type * as redemptions from "../redemptions.js";
import type * as replies from "../replies.js";
import type * as reports from "../reports.js";
import type * as requests from "../requests.js";
import type * as retention from "../retention.js";
import type * as rounds from "../rounds.js";
import type * as scans from "../scans.js";
import type * as search from "../search.js";
import type * as seed from "../seed.js";
import type * as seo from "../seo.js";
import type * as series from "../series.js";
import type * as stock from "../stock.js";
import type * as story from "../story.js";
import type * as surprise from "../surprise.js";
import type * as taste from "../taste.js";
import type * as team from "../team.js";
import type * as threads from "../threads.js";
import type * as transit from "../transit.js";
import type * as users from "../users.js";
import type * as visits from "../visits.js";
import type * as waitlist from "../waitlist.js";
import type * as walks from "../walks.js";
import type * as weather from "../weather.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  adminContent: typeof adminContent;
  adminSearch: typeof adminSearch;
  again: typeof again;
  alerts: typeof alerts;
  announcements: typeof announcements;
  apns: typeof apns;
  attest: typeof attest;
  attestNode: typeof attestNode;
  auth: typeof auth;
  awareness: typeof awareness;
  betaApk: typeof betaApk;
  card: typeof card;
  changes: typeof changes;
  cities: typeof cities;
  compat: typeof compat;
  crew: typeof crew;
  crons: typeof crons;
  descriptions: typeof descriptions;
  devices: typeof devices;
  digest: typeof digest;
  doorSign: typeof doorSign;
  drop: typeof drop;
  email: typeof email;
  evenings: typeof evenings;
  events: typeof events;
  facts: typeof facts;
  feed: typeof feed;
  feedback: typeof feedback;
  finder: typeof finder;
  finds: typeof finds;
  flags: typeof flags;
  follows: typeof follows;
  funnel: typeof funnel;
  gatherings: typeof gatherings;
  guides: typeof guides;
  home: typeof home;
  homeReminders: typeof homeReminders;
  hours: typeof hours;
  http: typeof http;
  hype: typeof hype;
  inbound: typeof inbound;
  inbox: typeof inbox;
  less: typeof less;
  "lib/access": typeof lib_access;
  "lib/address": typeof lib_address;
  "lib/again": typeof lib_again;
  "lib/age": typeof lib_age;
  "lib/alerts": typeof lib_alerts;
  "lib/announce": typeof lib_announce;
  "lib/appleToken": typeof lib_appleToken;
  "lib/attest": typeof lib_attest;
  "lib/authReturn": typeof lib_authReturn;
  "lib/awareness": typeof lib_awareness;
  "lib/bans": typeof lib_bans;
  "lib/cache": typeof lib_cache;
  "lib/card": typeof lib_card;
  "lib/changes": typeof lib_changes;
  "lib/city": typeof lib_city;
  "lib/compat": typeof lib_compat;
  "lib/deals": typeof lib_deals;
  "lib/describe": typeof lib_describe;
  "lib/description": typeof lib_description;
  "lib/device": typeof lib_device;
  "lib/digest": typeof lib_digest;
  "lib/disposable": typeof lib_disposable;
  "lib/drop": typeof lib_drop;
  "lib/env": typeof lib_env;
  "lib/euro": typeof lib_euro;
  "lib/evening": typeof lib_evening;
  "lib/extract": typeof lib_extract;
  "lib/facts": typeof lib_facts;
  "lib/feed": typeof lib_feed;
  "lib/feedback": typeof lib_feedback;
  "lib/fetchChecked": typeof lib_fetchChecked;
  "lib/findStats": typeof lib_findStats;
  "lib/flags": typeof lib_flags;
  "lib/gathering": typeof lib_gathering;
  "lib/googleToken": typeof lib_googleToken;
  "lib/guides": typeof lib_guides;
  "lib/holidays": typeof lib_holidays;
  "lib/hours": typeof lib_hours;
  "lib/hype": typeof lib_hype;
  "lib/images": typeof lib_images;
  "lib/inbox": typeof lib_inbox;
  "lib/instagram": typeof lib_instagram;
  "lib/items": typeof lib_items;
  "lib/journey": typeof lib_journey;
  "lib/links": typeof lib_links;
  "lib/live": typeof lib_live;
  "lib/loginCode": typeof lib_loginCode;
  "lib/longRun": typeof lib_longRun;
  "lib/mail": typeof lib_mail;
  "lib/mailHtml": typeof lib_mailHtml;
  "lib/manage": typeof lib_manage;
  "lib/match": typeof lib_match;
  "lib/names": typeof lib_names;
  "lib/notify": typeof lib_notify;
  "lib/osmHours": typeof lib_osmHours;
  "lib/perk": typeof lib_perk;
  "lib/picks": typeof lib_picks;
  "lib/placeGaps": typeof lib_placeGaps;
  "lib/placePage": typeof lib_placePage;
  "lib/plan": typeof lib_plan;
  "lib/program": typeof lib_program;
  "lib/pulse": typeof lib_pulse;
  "lib/pushKinds": typeof lib_pushKinds;
  "lib/rank": typeof lib_rank;
  "lib/rateLimit": typeof lib_rateLimit;
  "lib/reader": typeof lib_reader;
  "lib/recap": typeof lib_recap;
  "lib/recapCsv": typeof lib_recapCsv;
  "lib/redeem": typeof lib_redeem;
  "lib/reminder": typeof lib_reminder;
  "lib/reply": typeof lib_reply;
  "lib/report": typeof lib_report;
  "lib/requests": typeof lib_requests;
  "lib/roles": typeof lib_roles;
  "lib/roundLive": typeof lib_roundLive;
  "lib/scans": typeof lib_scans;
  "lib/search": typeof lib_search;
  "lib/security": typeof lib_security;
  "lib/send": typeof lib_send;
  "lib/series": typeof lib_series;
  "lib/sign": typeof lib_sign;
  "lib/signIns": typeof lib_signIns;
  "lib/social": typeof lib_social;
  "lib/span": typeof lib_span;
  "lib/stock": typeof lib_stock;
  "lib/story": typeof lib_story;
  "lib/subtitle": typeof lib_subtitle;
  "lib/surprise": typeof lib_surprise;
  "lib/taste": typeof lib_taste;
  "lib/team": typeof lib_team;
  "lib/terms": typeof lib_terms;
  "lib/thread": typeof lib_thread;
  "lib/time": typeof lib_time;
  "lib/token": typeof lib_token;
  "lib/town": typeof lib_town;
  "lib/transit": typeof lib_transit;
  "lib/trust": typeof lib_trust;
  "lib/visits": typeof lib_visits;
  "lib/waitlist": typeof lib_waitlist;
  "lib/walks": typeof lib_walks;
  "lib/weather": typeof lib_weather;
  links: typeof links;
  lists: typeof lists;
  live: typeof live;
  manage: typeof manage;
  map: typeof map;
  merge: typeof merge;
  mirror: typeof mirror;
  myData: typeof myData;
  notify: typeof notify;
  placePage: typeof placePage;
  places: typeof places;
  plans: typeof plans;
  program: typeof program;
  pulse: typeof pulse;
  recap: typeof recap;
  redemptions: typeof redemptions;
  replies: typeof replies;
  reports: typeof reports;
  requests: typeof requests;
  retention: typeof retention;
  rounds: typeof rounds;
  scans: typeof scans;
  search: typeof search;
  seed: typeof seed;
  seo: typeof seo;
  series: typeof series;
  stock: typeof stock;
  story: typeof story;
  surprise: typeof surprise;
  taste: typeof taste;
  team: typeof team;
  threads: typeof threads;
  transit: typeof transit;
  users: typeof users;
  visits: typeof visits;
  waitlist: typeof waitlist;
  walks: typeof walks;
  weather: typeof weather;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authEmail: import("@convex-dev/auth/components/email/_generated/component.js").ComponentApi<"authEmail">;
  authApple: import("@convex-dev/auth/components/apple/_generated/component.js").ComponentApi<"authApple">;
  authGoogle: import("@convex-dev/auth/components/google/_generated/component.js").ComponentApi<"authGoogle">;
};
