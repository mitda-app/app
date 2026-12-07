import { requireOptionalNativeModule } from 'expo';
import type * as Notifications from 'expo-notifications';

import { store } from '@/utils/guest';

import { CREW_KEY, parseCrewPush, writeCrew, type CrewSaved } from './feed';
import { target } from './target';

// iOS: the widgets' cards (feed.ts) and the server's silent `crew` push, which rewrites the Crew widget with the app closed.
export * from './feed';

const PUSH_TASK = 'widgets-push';

// The silent push: runs with the app in the background or (launched by iOS for it) not started at all. Must be defined
// when this module loads, so the root layout imports `@/widgets`.
if (target && requireOptionalNativeModule('ExpoTaskManager')) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only when the native modules exist
  const TaskManager = require('expo-task-manager') as typeof import('expo-task-manager');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const N = require('expo-notifications') as typeof Notifications;
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(PUSH_TASK, async ({ data }) => {
    if (!data || 'actionIdentifier' in data) return;
    try {
      // Where the payload sits differs by how iOS hands the push over: under `data`, or at the top.
      const out = parseCrewPush((data as { data?: unknown }).data) ?? parseCrewPush(data);
      const now = Date.now();
      const saved = store.json<CrewSaved>(CREW_KEY, { plans: [], crew: true });
      if (out && saved.authed !== false) writeCrew(out, saved, now, now);
    } catch (e) {
      console.warn('widgets: crew push failed', e);
    }
  });
  N.registerTaskAsync(PUSH_TASK).catch(() => {});
}
