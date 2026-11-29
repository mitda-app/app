import { requireOptionalNativeModule } from 'expo';
import type { LiveActivity, LiveActivityComponent, LiveActivityFactory } from 'expo-widgets';

import { HeimwegLive } from '../../modules/heimweg-live';

// iOS only (imported by heimweg.ios.ts and round-live.ios.ts): the expo-widgets plumbing both Live Activities share.
// An app built before expo-widgets was added has no ExpoWidgets module, and importing the package throws on load:
// load it only when it's there, otherwise everything acts as "not supported".
// eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only when the native module exists
const widgets = requireOptionalNativeModule('ExpoWidgets') ? (require('expo-widgets') as typeof import('expo-widgets')) : undefined;

const TOKEN_WAIT_MS = 3000;

/**
 * One Live Activity kind. The widget runtime can't import i18n or the theme, and a server push carries only the state.
 * So the strings, the event title and the tint (`bake`) go into the layout source itself: babel turned the layout into
 * a string ('widget' directive), and its placeholder literal becomes that JSON. Re-registering replaces the stored layout.
 */
export function liveActivityKit<P extends object>(o: {
  name: string;
  layout: unknown;
  placeholder: string;
  bake: (title: string) => object;
  /** The title to re-register with after a restart. */
  savedTitle: () => string | undefined;
  /** An activity's APNs update token arrived or rotated. */
  onToken: (activityId: string, token: string) => void;
}) {
  function register(title: string): LiveActivityFactory<P> {
    const source = o.layout;
    if (typeof source !== 'string') throw new Error(`${o.name} layout was not compiled as a widget`);
    const layout = source.replace(new RegExp(`(["'])${o.placeholder}\\1`), () => JSON.stringify(o.bake(title)));
    if (layout === source) throw new Error(`${o.name} layout placeholder not found`);
    return widgets!.createLiveActivity<P>(o.name, layout as unknown as LiveActivityComponent<P>);
  }

  let factory: LiveActivityFactory<P> | undefined;
  function getFactory(title?: string) {
    if (title !== undefined || !factory) factory = register(title ?? o.savedTitle() ?? '');
    return factory;
  }

  const instances = () => (HeimwegLive && widgets ? getFactory().getInstances() : []);
  const find = (id: string) => instances().find((a) => a.getId() === id);

  const watched = new Set<string>();
  function watch(activity: LiveActivity<P>) {
    const id = activity.getId();
    if (watched.has(id)) return;
    watched.add(id);
    activity.addPushTokenListener(({ activityId, pushToken }) => o.onToken(activityId, pushToken));
  }

  function supported(): boolean {
    try {
      return (!!widgets && HeimwegLive?.enabled()) ?? false;
    } catch {
      return false;
    }
  }

  /** Ends every activity of this kind (one at a time, also ones left over from an earlier install or crash), then starts one. */
  async function start(title: string, props: P, url: string, staleDate?: Date) {
    await Promise.all(instances().map((a) => a.end('immediate').catch(() => {})));
    return getFactory(title).start(props, url, staleDate);
  }

  /** ActivityKit hands out the update token shortly after the start; wait a moment so the caller usually gets it. */
  function firstToken(activity: LiveActivity<P>) {
    return new Promise<string | undefined>((resolve) => {
      const timer = setTimeout(() => done(undefined), TOKEN_WAIT_MS);
      const sub = activity.addPushTokenListener((e) => done(e.pushToken));
      function done(token: string | undefined) {
        clearTimeout(timer);
        sub.remove();
        resolve(token);
      }
      activity.getPushToken().then((token) => token && done(token), () => {});
    });
  }

  return { find, watch, supported, start, firstToken };
}
