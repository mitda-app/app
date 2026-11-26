import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState } from 'react';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { Sheet } from '@/components/sheet';
import { duration } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useNudge } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { CrewNotifyButton } from '@/screens/crew';
import { formatPrice, formatShort } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { publicUrl, shareLink } from '@/utils/share';
import { cardUrl } from '@/utils/site';

type Plan = NonNullable<FunctionReturnType<typeof api.plans.get>>;

/** Option B text (SHARING.md): short option lines that fit WhatsApp poll options, link at the end. */
export function planText(plan: Plan, link: string, age: number | undefined) {
  const lines = plan.options.map((o, i) => {
    const deal = o.deal && dealFor(o.deal, age)?.deal;
    const detail = [formatShort(o.startsAt), formatPrice(o), deal ? t('feed.deal', { count: deal.minGroupSize, perk: deal.perk }) : null]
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
  const { age } = useAge();
  const latestNudge = useNudge();
  const nudge = useRef(latestNudge);
  useEffect(() => {
    nudge.current = latestNudge;
  });
  // The plan is saved: once this sheet is closed, offer an account (not on top of the share sheet).
  useEffect(() => () => void setTimeout(() => nudge.current('plan'), duration.small), []);

  const shareB = async () => {
    if (!plan) return;
    try {
      const result = await shareImageAndText(token, planText(plan, publicUrl(path), age));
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
    // The rare brand moment: the plan exists.
    <Sheet
      kind="moment"
      hero={<BrandMark kind="symbol" size={56} />}
      title={t('share.headline')}
      // A note, not a toast: the sheet stays open and would cover one.
      status={note ?? {}}
      actions={
        <>
          {/* The link is the one filled action (PRODUCT §3 P2); the rest sits below as the quiet alternatives. */}
          <Button icon="share" label={t('share.a')} onPress={() => shareLink(path, t('vote.shareTitle'))} />
          <Button variant="tonal" icon="vote" label={t('share.openVote')} onPress={() => router.replace({ pathname: '/v/[token]', params: { token } })} />
          {/* Only with a crew: one push with the vote link to the people you usually plan with (docs/tech/SOCIAL.md). */}
          <CrewNotifyButton token={token} />
          <Button variant="plain" icon="image" label={t('share.b')} onPress={shareB} />
        </>
      }
    />
  );
}
