import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, space } from '@/constants/theme';
import { t } from '@/i18n';
import { formatPrice, formatShort } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { publicUrl, shareLink } from '@/utils/share';
import { cardUrl } from '@/utils/site';

type Plan = NonNullable<FunctionReturnType<typeof api.plans.get>>;

/** Option B text (SHARING.md): short option lines that fit WhatsApp poll options, link at the end. */
export function planText(plan: Plan, link: string) {
  const lines = plan.options.map((o, i) => {
    const detail = [formatShort(o.startsAt), formatPrice(o), o.deal ? t('feed.deal', { count: o.deal.minGroupSize, perk: o.deal.perk }) : null]
      .filter(Boolean)
      .join(', ');
    return `${i + 1}) ${o.title}${o.placeName ? ` @ ${o.placeName}` : ''} – ${detail}`;
  });
  return [t('share.textHeadline'), ...lines, t('share.textTip'), `${t('share.textLink')} ${link}`].join('\n');
}

async function shareImageAndText(token: string, text: string): Promise<'shared' | 'fallback'> {
  if (process.env.EXPO_OS === 'web') {
    const blob = await (await fetch(cardUrl(token))).blob();
    const file = new window.File([blob], 'mitda.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text }).catch(() => {});
      return 'shared';
    }
    // Desktop browsers can't share files: copy the text and open the image to save.
    await Clipboard.setStringAsync(text);
    window.open(cardUrl(token), '_blank');
    return 'fallback';
  }
  // The share sheet takes one file, so the text goes to the clipboard first (pasted into the poll).
  await Clipboard.setStringAsync(text);
  const image = await File.downloadFileAsync(cardUrl(token), new File(Paths.cache, `mitda-${token}.png`), { idempotent: true });
  await Sharing.shareAsync(image.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('share.b') });
  return 'fallback';
}

/** Share sheet after composing (SHARING.md): A = vote link, primary; B = image & text, muted but always there. */
export function ShareSheet({ token }: { token: string }) {
  const router = useRouter();
  const plan = useQuery(api.plans.get, { token });
  const [note, setNote] = useState<{ text: string; error?: boolean }>();
  const path = `/v/${token}`;

  const shareB = async () => {
    if (!plan) return;
    try {
      const result = await shareImageAndText(token, planText(plan, publicUrl(path)));
      if (result === 'fallback') {
        haptic.success();
        setNote({ text: process.env.EXPO_OS === 'web' ? t('share.copiedWeb') : t('share.copied') });
      }
    } catch {
      haptic.error();
      setNote({ text: t('share.error'), error: true });
    }
  };

  return (
    <ThemedView style={{ padding: space.lg, gap: space.lg, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }}>
      <View style={{ gap: space.xs }}>
        <Button icon="share" label={t('share.a')} onPress={() => shareLink(path, t('vote.shareTitle'))} />
        <ThemedText variant="caption" tone="secondaryLabel" style={{ textAlign: 'center' }}>
          {t('share.aHint')}
        </ThemedText>
      </View>
      <View style={{ gap: space.xs }}>
        <Button variant="plain" icon="image" label={t('share.b')} onPress={shareB} />
        <ThemedText variant="caption" tone="tertiaryLabel" style={{ textAlign: 'center' }}>
          {t('share.bHint')}
        </ThemedText>
      </View>
      {note ? (
        <ThemedText variant="subhead" tone={note.error ? 'destructive' : 'secondaryLabel'} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
          {note.text}
        </ThemedText>
      ) : null}
      <Button variant="tonal" label={t('share.openVote')} onPress={() => router.replace({ pathname: '/v/[token]', params: { token } })} />
    </ThemedView>
  );
}
