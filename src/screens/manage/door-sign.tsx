import { useMutation, useQuery } from 'convex/react';
import { File, Paths } from 'expo-file-system';
import { useRouter, type Href } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { SIGN_PAPER, signPath, type SignSource } from '@convex/lib/scans';
import { Card, SectionHeader } from '@/components/card';
import { FormScreen, Section, SwitchRow } from '@/components/form';
import { Photo } from '@/components/media';
import { Swap } from '@/components/motion';
import { Message, OfflineMessage, useOffline } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { StatTile, StatTiles } from '@/components/stat-tile';
import { ThemedText } from '@/components/themed-text';
import { colors, radius, shadow, signPreview, space, touchTarget } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { i18n, t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { CONVEX_HTTP } from '@/utils/origins';
import { printHtml } from '@/utils/print';

import { NotFound, Page, PageSkeleton } from './page';

const SOURCES = (['door', 'table'] as const).map((value) => ({ value, label: t(`manage.sign.${value}`) }));

/** The sign's picture, the same one for the preview and the paper (convex/doorSign.tsx). */
const signUrl = (code: string, source: SignSource, bw: boolean) =>
  `${CONVEX_HTTP}/doorsign?c=${signPath(code, source).slice(3)}${bw ? '&bw=1' : ''}&l=${i18n.locale.startsWith('de') ? 'de' : 'en'}`;

/** A page that holds nothing but the sign, on its own paper size and without margins: what the browser prints. */
const printPage = (src: string, source: SignSource) => {
  const { width, height } = SIGN_PAPER[source];
  return `<!doctype html><html><head><style>@page{size:${width}mm ${height}mm;margin:0}html,body{margin:0}img{display:block;width:${width}mm;height:${height}mm}</style></head><body><img src="${src}" alt=""></body></html>`;
};

/**
 * The web prints the sign through the browser (its paper size set by the page); a phone hands the picture to the share
 * sheet, where "Drucken" and the printer apps are. Throws when the picture does not load.
 */
async function print(url: string, source: SignSource, bw: boolean) {
  if (process.env.EXPO_OS === 'web') {
    const res = await fetch(url);
    if (!res.ok) throw new Error('sign');
    const src = URL.createObjectURL(await res.blob());
    await printHtml(printPage(src, source));
    // The frame holds the picture by then.
    setTimeout(() => URL.revokeObjectURL(src), 60_000);
    return;
  }
  const image = await File.downloadFileAsync(url, new File(Paths.cache, `mitda-${source}${bw ? '-bw' : ''}.png`), { idempotent: true });
  await Sharing.shareAsync(image.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('manage.sign.print') });
}

/**
 * /manage/[org]/sign/[id]: the sign a Place prints for its door (A4) or its tables (A6), as it prints
 * (docs/design/mockups/v145-karte-schild.html, section B; docs/tech/MANAGE.md "The sign"). The two carry different codes,
 * so the scans below say which one works.
 */
export function ManageSign({ org, placeId }: { org: string; placeId: string }) {
  const router = useRouter();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => queryClock());
  const sign = useQuery(api.scans.forPlace, { organizerId: org, placeId, now });
  const ensureCode = useMutation(api.scans.ensureCode);
  const { offline, retry } = useOffline(sign === undefined);
  const [source, setSource] = useState<SignSource>('door');
  const [bw, setBw] = useState(false);
  const { run, busy, error } = useRun(() => t('manage.sign.failed'));
  const title = t('manage.sign.row');

  // The first visit gives the Place its code; it then arrives with the query.
  const missing = !!sign && sign.published && !sign.code;
  useEffect(() => {
    if (missing) void ensureCode({ organizerId: org, placeId }).catch(() => {});
  }, [missing, ensureCode, org, placeId]);

  const back = () => router.replace(`/manage/${org}/place` as Href);
  if (sign === null) {
    return (
      <Page title={title}>
        <NotFound back={t('manage.shell.tab.place')} onBack={back} />
      </Page>
    );
  }
  if (sign && !sign.published) {
    return (
      <Page title={title}>
        <Message icon="eyeOff" title={t('manage.shell.notPublic')} body={t('manage.sign.rowNotLive')} action={{ label: t('manage.shell.tab.place'), onPress: back }} />
      </Page>
    );
  }
  if (!sign?.code) return <Page title={title}>{offline ? <OfflineMessage onRetry={retry} /> : <PageSkeleton />}</Page>;

  const url = signUrl(sign.code, source, bw);
  const paper = SIGN_PAPER[source];
  const scanned = sign.door + sign.table > 0;
  return (
    <FormScreen
      title={title}
      submitLabel={t('manage.sign.print')}
      busyLabel={t('manage.sign.preparing')}
      busy={busy}
      error={error}
      onSubmit={() => void run(() => print(url, source, bw))}
      asideTitle={t('manage.sign.previewTitle')}
      // A well of one height for both sheets: nothing below moves when the sign is switched.
      aside={
        <View style={{ height: signPreview.well, alignItems: 'center', justifyContent: 'center' }}>
          <Swap id={url}>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={t(`manage.sign.preview.${source}`)}
              style={{ width: signPreview[source], aspectRatio: paper.width / paper.height, borderRadius: radius.xs, overflow: 'hidden', backgroundColor: colors.fill, boxShadow: shadow.sticker }}>
              <Photo uri={url} frame={paper.width / paper.height} />
            </View>
          </Swap>
        </View>
      }>
      <Section bare>
        <Segmented options={SOURCES} value={source} onChange={setSource} />
      </Section>
      <View style={{ gap: space.sm }}>
        <SectionHeader
          title={t('manage.sign.scans')}
          accessory={
            <ThemedText variant="subhead" tone="secondaryLabel">
              {t('manage.sign.scansRange')}
            </ThemedText>
          }
        />
        {/* The first scan turns the sentence into the two numbers. Once there are scans a sign without any shows its 0: that is the answer to "which one works". */}
        <Swap id={scanned ? 'numbers' : 'none'}>
          {scanned ? (
            <StatTiles>
              <StatTile value={sign.door} label={t('manage.sign.door')} />
              <StatTile value={sign.table} label={t('manage.sign.table')} />
            </StatTiles>
          ) : (
            <Card style={{ minHeight: touchTarget * 1.5, justifyContent: 'center' }}>
              <ThemedText tone="secondaryLabel">{t('manage.sign.noScans')}</ThemedText>
            </Card>
          )}
        </Swap>
      </View>
      <Section>
        <SwitchRow icon="print" label={t('manage.sign.bw')} hint={t('manage.sign.bwHint')} value={bw} onValueChange={setBw} />
      </Section>
    </FormScreen>
  );
}
