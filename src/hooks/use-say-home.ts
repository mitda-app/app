import type { OptimisticUpdate } from 'convex/browser';
import { useMutation } from 'convex/react';
import * as Linking from 'expo-linking';
import { Share } from 'react-native';

import { api } from '@convex/_generated/api';
import { useToast } from '@/components/toast';
import { t } from '@/i18n';
import { people } from '@/utils/people';
import { openUrl } from '@/utils/share';
import { noteReview } from '@/utils/store-review';

/** Optimistic: the crew card and my row in each open round turn "daheim" at once; the server's answer confirms it. */
const saidHome: OptimisticUpdate<Record<string, never>> = (store) => {
  const now = Date.now();
  for (const { args, value } of store.getAllQueries(api.crew.out)) if (value) store.setQuery(api.crew.out, args, { ...value, home: value.home ?? now });
  for (const { args, value } of store.getAllQueries(api.rounds.get)) {
    if (value?.canHome) store.setQuery(api.rounds.get, args, { ...value, who: value.who.map((w) => (w.me ? { ...w, say: 'home' as const, sayAt: now } : w)) });
  }
};

/**
 * "Bin daheim" (docs/tech/SOCIAL.md): tells everyone you were out with tonight (rounds and crew, `home.say`) and says
 * who knows in a toast. Throws on a server error, so the caller's runner shows it.
 */
export function useSayHome() {
  const say = useMutation(api.home.say).withOptimisticUpdate(saidHome);
  const toast = useToast();
  return async () => {
    const { names } = await say({});
    noteReview('home');
    toast.show(names.length ? t('social.home.told', { who: people(names), count: names.length }) : t('social.home.toldNobody'), { sleepy: true });
    return names;
  };
}

/**
 * "Auch per WhatsApp sagen": the text straight into WhatsApp (the person picks the chat there). Without WhatsApp the
 * system share sheet; on the web wa.me, which opens WhatsApp or its web page.
 */
export async function shareHome() {
  const text = t('social.home.text');
  if (process.env.EXPO_OS === 'web') return void openUrl(`https://wa.me/?text=${encodeURIComponent(text)}`);
  try {
    await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(text)}`);
  } catch {
    await Share.share({ message: text }).catch(() => {});
  }
}
