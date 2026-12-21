import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { Share } from 'react-native';

import type { ShareStep } from '@convex/lib/pulse';
import { visitorPlatform } from '@/utils/app-links';
import { track, trackUse } from '@/utils/funnel';
import { haptic } from '@/utils/haptics';
import { hashString } from '@/utils/hash';
import { WEB_ORIGIN } from '@/utils/origins';
import { storyUrl } from '@/utils/site';

import { StoryShare } from '../../modules/story-share';

const web = process.env.EXPO_OS === 'web';

/** A shared link: on the public site; without one (dev) the app/dev URL. Server pages use structured-data `siteUrl`. */
export const publicUrl = (path: string) => (WEB_ORIGIN ? WEB_ORIGIN + path : Linking.createURL(path));

/**
 * Native share sheet (iOS share sheet / Android sharesheet). The web shares through the Web Share API on a phone only;
 * a desktop browser copies the link (its share dialog is not what anyone expects there), and shares only if copying is
 * refused. Returns 'copied' so the caller can show an inline confirmation (haptics are never the only feedback), and
 * 'failed' when neither worked.
 * `sent`: a plan's link (docs/tech/SHARING.md "Measuring"). It counts as that step instead of the generic `shareItem`,
 * and only once the system's share went out: not when it was dismissed (iOS and the web say so; Android never does, so
 * there an opened sheet counts), and not for a copy.
 */
export async function shareLink(path: string, title: string, sent?: ShareStep): Promise<'shared' | 'copied' | 'failed'> {
  if (!sent) trackUse('shareItem');
  const url = publicUrl(path);
  if (web && !(visitorPlatform() && navigator.share)) {
    if (await copyLink(path)) return 'copied';
    if (!navigator.share) return 'failed';
  }
  try {
    if (web) await navigator.share({ title, url });
    // iOS shows `url` as a rich link; Android only reads `message`.
    else if ((await Share.share(process.env.EXPO_OS === 'ios' ? { url, message: title } : { message: `${title}\n${url}`, title })).action === Share.dismissedAction) return 'shared';
  } catch (e) {
    // Dismissed: nothing to do. The web's share refused for another reason (no permission, gesture spent): copy instead.
    if (web && (e as Error | undefined)?.name !== 'AbortError') return (await copyLink(path)) ? 'copied' : 'failed';
    return 'shared';
  }
  if (sent) track(sent);
  return 'shared';
}

/** A text through the system's share sheet, with a page's link behind it (`path`). Without a share sheet (a desktop browser) it is copied. */
export async function shareText(text: string, path?: string): Promise<'shared' | 'copied'> {
  const url = path && publicUrl(path);
  const message = [text, url].filter(Boolean).join('\n');
  if (!web) {
    await Share.share({ message }).catch(() => {});
    return 'shared';
  }
  if (visitorPlatform() && navigator.share) {
    try {
      await navigator.share({ text, ...(url && { url }) });
      return 'shared';
    } catch (e) {
      if ((e as Error | undefined)?.name === 'AbortError') return 'shared';
    }
  }
  await Clipboard.setStringAsync(message);
  haptic.success();
  return 'copied';
}

/** What can go to an Instagram story: an event (`e`) or an open round (`r`), by id (docs/tech/SHARING.md "Story"). */
export type StoryOf = { kind: 'e' | 'r'; id: string; /** The Place's own sentence for the sticker (`posts.used` was told it). */ own?: string };

// Meta's app id, which Instagram asks every app that sends it stories for. Empty: no "In deine Story" anywhere.
const META_APP_ID = process.env.EXPO_PUBLIC_META_APP_ID ?? '';
let instagram: Promise<boolean> | undefined;

/** "In deine Story" can be offered: a build with the module, an app id, Instagram installed. Asked once per app run. */
export function storyAvailable(): Promise<boolean> {
  if (!META_APP_ID || !StoryShare) return Promise.resolve(false);
  return (instagram ??= StoryShare.available().catch(() => false));
}

// The two pictures of a story, once they are on the device: a second tap within five minutes (as long as the server
// keeps them) hands them over at once. Not fetched ahead of the tap: the server limits pictures per IP, and a campus
// shares one.
const STORY_FRESH = 5 * 60 * 1000;
const stories = new Map<string, { at: number; files: Promise<[{ uri: string }, { uri: string }]>; done: boolean }>();
const storyKey = ({ kind, id, own }: StoryOf) => `${kind}-${id}${own ? `-${hashString(own)}` : ''}`;
function storyFiles({ kind, id, own }: StoryOf) {
  const key = storyKey({ kind, id, own });
  const kept = stories.get(key);
  if (kept && Date.now() - kept.at < STORY_FRESH) return kept;
  const file = (part: 'bg' | 'sticker') => File.downloadFileAsync(storyUrl(kind, id, part, part === 'sticker' ? own : undefined), new File(Paths.cache, `story-${key}-${part}.png`), { idempotent: true });
  const entry = { at: Date.now(), files: Promise.all([file('bg'), file('sticker')]), done: false };
  stories.set(key, entry);
  entry.files.then(
    () => (entry.done = true),
    () => stories.delete(key), // a failed download is asked again on the next tap
  );
  return entry;
}

/** The story's pictures are on the device already: the hand-over is instant, no "one moment" needed. */
export const storyReady = (story: StoryOf) => {
  const kept = stories.get(storyKey(story));
  return !!kept?.done && Date.now() - kept.at < STORY_FRESH;
};

/**
 * Opens Instagram's story composer with our picture behind and our sticker on top (rendered by the server), and puts the
 * link on the clipboard for the link sticker. `src=story` on the link is what the Numbers page counts (`storyOpen`).
 * False when it didn't work (offline, Instagram refused): the caller says so.
 */
export async function shareStory(path: string, story: StoryOf): Promise<boolean> {
  trackUse('shareStory');
  try {
    const [bg, sticker] = await storyFiles(story).files;
    return (await StoryShare?.share(META_APP_ID, bg.uri, sticker.uri, publicUrl(`${path}?src=story`))) ?? false;
  } catch {
    return false;
  }
}

/** Copies the link; false when the browser refuses (no permission, page not focused). */
export async function copyLink(path: string) {
  try {
    await Clipboard.setStringAsync(publicUrl(path));
  } catch {
    return false;
  }
  haptic.success();
  return true;
}

/**
 * Opens a URL outside the app. Web: another site in a new tab (in place when the browser blocks it, e.g. after an
 * await), mail and phone links in place, so no empty tab is left behind. Native: the OS.
 */
export function openUrl(url: string) {
  if (!web) return Linking.openURL(url);
  if (/^(mailto|tel):/i.test(url)) location.href = url;
  else {
    const tab = window.open(url, '_blank');
    if (tab) tab.opener = null;
    else location.href = url;
  }
  return Promise.resolve();
}

// Apple Maps: the app's own scheme on iOS, its universal link for an iPhone's browser (which opens the Maps app).
const appleMaps = process.env.EXPO_OS === 'ios' ? 'maps://' : 'https://maps.apple.com/';
const apple = () => visitorPlatform() === 'ios';

type LatLng = { lat: number; lng: number };
const modes = { walk: ['w', 'walking'], transit: ['r', 'transit'], car: ['d', 'driving'] } as const;

/** Directions from `from` to `to` in that travel mode, in Apple Maps or Google Maps (whose universal link opens the app when it's installed, else the website). */
function openDirections(app: 'apple' | 'google', from: LatLng, to: LatLng, mode: keyof typeof modes) {
  trackUse('route');
  const a = `${from.lat},${from.lng}`;
  const b = `${to.lat},${to.lng}`;
  const [apple, google] = modes[mode];
  return openUrl(
    app === 'apple' ? `${appleMaps}?saddr=${a}&daddr=${b}&dirflg=${apple}` : `https://www.google.com/maps/dir/?api=1&origin=${a}&destination=${b}&travelmode=${google}`,
  );
}

/** Public transport from `from` to `to` in Apple Maps or Google Maps: their live times and alternatives (docs/tech/TRANSIT.md). */
export const openTransitRoute = (app: 'apple' | 'google', from: LatLng, to: LatLng) => openDirections(app, from, to, 'transit');

/** From one stop of an evening to the next in that travel mode: Apple Maps on an iPhone, Google Maps elsewhere (docs/tech/SURPRISE_ME.md). */
export const openRoute = (from: LatLng, to: LatLng, mode: keyof typeof modes) => openDirections(apple() ? 'apple' : 'google', from, to, mode);

/**
 * Opens the system maps app with the address (Apple Maps on an iPhone, Google Maps / chooser elsewhere).
 * `at`: a point the address doesn't say, e.g. an entrance of a big site; `query` is then only the label of its pin.
 */
export function openInMaps(query: string, at?: LatLng) {
  trackUse('route');
  const q = encodeURIComponent(query);
  const ll = at && `${at.lat},${at.lng}`;
  const url = apple()
    ? `${appleMaps}?q=${q}${ll ? `&ll=${ll}` : ''}`
    : process.env.EXPO_OS === 'android'
      ? ll
        ? `geo:0,0?q=${ll}(${q})`
        : `geo:0,0?q=${q}`
      : `https://www.google.com/maps/search/?api=1&query=${ll ?? q}`;
  return openUrl(url);
}

/** Searches `query` around `at` in the maps app, e.g. taxis near the venue (Apple Maps on an iPhone, Google Maps elsewhere). */
export function openNearby(query: string, at: LatLng) {
  const q = encodeURIComponent(query);
  return openUrl(apple() ? `${appleMaps}?q=${q}&sll=${at.lat},${at.lng}&z=15` : `https://www.google.com/maps/search/${q}/@${at.lat},${at.lng},15z`);
}

/** "Auf Karte zeigen": the map tab, flown to this place with its pin highlighted (src/screens/map/index.tsx). */
export function showOnMap(place: { _id: string; name: string; lat: number; lng: number; radiusM?: number | null }) {
  router.navigate({
    pathname: '/map',
    params: { focus: place._id, name: place.name, lat: String(place.lat), lng: String(place.lng), ...(place.radiusM && { radius: String(place.radiusM) }) },
  });
}
