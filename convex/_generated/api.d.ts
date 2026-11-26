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
import type * as auth from "../auth.js";
import type * as card from "../card.js";
import type * as crew from "../crew.js";
import type * as crons from "../crons.js";
import type * as drop from "../drop.js";
import type * as email from "../email.js";
import type * as events from "../events.js";
import type * as feed from "../feed.js";
import type * as follows from "../follows.js";
import type * as http from "../http.js";
import type * as hype from "../hype.js";
import type * as lib_access from "../lib/access.js";
import type * as lib_age from "../lib/age.js";
import type * as lib_authReturn from "../lib/authReturn.js";
import type * as lib_deals from "../lib/deals.js";
import type * as lib_drop from "../lib/drop.js";
import type * as lib_env from "../lib/env.js";
import type * as lib_hype from "../lib/hype.js";
import type * as lib_images from "../lib/images.js";
import type * as lib_manage from "../lib/manage.js";
import type * as lib_notify from "../lib/notify.js";
import type * as lib_plan from "../lib/plan.js";
import type * as lib_rank from "../lib/rank.js";
import type * as lib_rateLimit from "../lib/rateLimit.js";
import type * as lib_redeem from "../lib/redeem.js";
import type * as lib_search from "../lib/search.js";
import type * as lib_series from "../lib/series.js";
import type * as lib_social from "../lib/social.js";
import type * as lib_stock from "../lib/stock.js";
import type * as lib_surprise from "../lib/surprise.js";
import type * as lib_team from "../lib/team.js";
import type * as lib_time from "../lib/time.js";
import type * as lib_transit from "../lib/transit.js";
import type * as lib_weather from "../lib/weather.js";
import type * as lists from "../lists.js";
import type * as manage from "../manage.js";
import type * as mirror from "../mirror.js";
import type * as notify from "../notify.js";
import type * as places from "../places.js";
import type * as plans from "../plans.js";
import type * as redemptions from "../redemptions.js";
import type * as requests from "../requests.js";
import type * as rounds from "../rounds.js";
import type * as search from "../search.js";
import type * as seed from "../seed.js";
import type * as series from "../series.js";
import type * as stock from "../stock.js";
import type * as surprise from "../surprise.js";
import type * as team from "../team.js";
import type * as transit from "../transit.js";
import type * as users from "../users.js";
import type * as weather from "../weather.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  adminContent: typeof adminContent;
  auth: typeof auth;
  card: typeof card;
  crew: typeof crew;
  crons: typeof crons;
  drop: typeof drop;
  email: typeof email;
  events: typeof events;
  feed: typeof feed;
  follows: typeof follows;
  http: typeof http;
  hype: typeof hype;
  "lib/access": typeof lib_access;
  "lib/age": typeof lib_age;
  "lib/authReturn": typeof lib_authReturn;
  "lib/deals": typeof lib_deals;
  "lib/drop": typeof lib_drop;
  "lib/env": typeof lib_env;
  "lib/hype": typeof lib_hype;
  "lib/images": typeof lib_images;
  "lib/manage": typeof lib_manage;
  "lib/notify": typeof lib_notify;
  "lib/plan": typeof lib_plan;
  "lib/rank": typeof lib_rank;
  "lib/rateLimit": typeof lib_rateLimit;
  "lib/redeem": typeof lib_redeem;
  "lib/search": typeof lib_search;
  "lib/series": typeof lib_series;
  "lib/social": typeof lib_social;
  "lib/stock": typeof lib_stock;
  "lib/surprise": typeof lib_surprise;
  "lib/team": typeof lib_team;
  "lib/time": typeof lib_time;
  "lib/transit": typeof lib_transit;
  "lib/weather": typeof lib_weather;
  lists: typeof lists;
  manage: typeof manage;
  mirror: typeof mirror;
  notify: typeof notify;
  places: typeof places;
  plans: typeof plans;
  redemptions: typeof redemptions;
  requests: typeof requests;
  rounds: typeof rounds;
  search: typeof search;
  seed: typeof seed;
  series: typeof series;
  stock: typeof stock;
  surprise: typeof surprise;
  team: typeof team;
  transit: typeof transit;
  users: typeof users;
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
