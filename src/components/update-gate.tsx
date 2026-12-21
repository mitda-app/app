// A build too old for the backend (convex/lib/compat.ts) shows one screen: "please update", instead of breaking.
import { useQuery } from 'convex/react';
import * as Application from 'expo-application';
import * as Linking from 'expo-linking';
import * as Updates from 'expo-updates';
import { Component, useState, type ReactNode } from 'react';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { API_LEVEL } from '@convex/lib/compat';
import { Button } from '@/components/button';
import { fadeIn, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { ThemedView } from '@/components/themed-view';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { visitorPlatform } from '@/utils/app-links';
import { haptic } from '@/utils/haptics';
import { ownStoreUrl } from '@/utils/own-store';

/**
 * Renders the app untouched while the answer is out or the build is new enough, so it never delays startup.
 * @use Once in the root layout, around the app: a build that is too old gets the update screen in place of the app.
 * @not Anywhere but the root layout. A screen that failed to load (`Message`, `RouteError`).
 */
export function UpdateGate({ children }: { children: ReactNode }) {
  const compat = useQuery(api.compat.check, {});
  const outdated = !!compat && API_LEVEL < compat.min;
  return outdated ? <UpdateScreen /> : <Catch compat={compat}>{children}</Catch>;
}

/**
 * The usual way an old build breaks is a screen that throws (a changed function). That would take the root
 * ErrorBoundary and this gate with it, so a throw below waits here for the answer: once it is in, an old build gets the
 * update screen (the gate above swaps this out) and a current one passes the error on to the root ErrorBoundary.
 * While waiting it shows nothing; the answer comes over the same connection that delivered the error. An error that
 * did not come over it (offline, a render bug) would wait for good: after `WAIT_MS` it goes on to the root anyway.
 */
const WAIT_MS = 3000;
class Catch extends Component<{ compat: { min: number } | undefined; children: ReactNode }, { error?: unknown; waited?: boolean }> {
  state: { error?: unknown; waited?: boolean } = {};
  timer?: ReturnType<typeof setTimeout>;
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  componentDidCatch() {
    if (!this.props.compat) this.timer ??= setTimeout(() => this.setState({ waited: true }), WAIT_MS);
  }
  componentWillUnmount() {
    clearTimeout(this.timer);
  }
  render() {
    if (this.state.error === undefined) return this.props.children;
    if (this.props.compat || this.state.waited) throw this.state.error;
    return null;
  }
}

/**
 * Opens this build's store page and says whether it did. A build made without the store links still finds Play by its
 * package id; on iOS Apple is asked for the page of this bundle id, which exists once the app is listed (own-store.ts).
 */
async function openStore() {
  const platform = visitorPlatform();
  const url = platform && (await ownStoreUrl(platform, Application.applicationId));
  if (!url) return false;
  return Linking.openURL(url).then(
    () => true,
    () => false,
  );
}

function UpdateScreen() {
  const [busy, setBusy] = useState(false);
  // Nothing came over the air and no store page opened: the screen says where to go instead of a button that does nothing.
  const [stuck, setStuck] = useState(false);
  const update = async () => {
    // A reload fetches the new bundle on the web.
    if (process.env.EXPO_OS === 'web') return window.location.reload();
    setBusy(true);
    // Dev client: no updates, only the store.
    if (Updates.isEnabled) {
      try {
        const { isNew } = await Updates.fetchUpdateAsync();
        if (isNew) return await Updates.reloadAsync();
      } catch {}
    }
    // No newer bundle for this binary (the fix needs a new build), or the fetch failed.
    const opened = await openStore();
    if (!opened) haptic.error();
    setStuck(!opened);
    setBusy(false);
  };
  return (
    <Animated.View entering={fadeIn} style={{ flex: 1 }}>
      <ThemedView style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        {/* The button stays: a tap checks again, over the air and in the store. */}
        <Swap id={stuck ? 'stuck' : 'ask'}>
          <Message icon="clock" title={t('update.title')} body={stuck ? t('update.store', { store: process.env.EXPO_OS === 'ios' ? 'App Store' : 'Play Store' }) : t('update.body')} />
        </Swap>
        {/* Message's padding is for a lone message: pull its own button up to it (Message's action has no busy state). */}
        <Button label={t('update.action')} onPress={update} busy={busy} style={{ marginTop: -space.xxl }} />
      </ThemedView>
    </Animated.View>
  );
}
