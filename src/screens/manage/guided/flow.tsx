// What the guided forms share: how far along you are, the big choices of a question, and the end of a flow.
import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Illustration } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { colors, manageLayout, radius, space, useBrand } from '@/constants/theme';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';

import { factHref } from '../facts/model';
import { Page } from '../page';

/** The question over its answers, and the bars of how many are behind you. */
export function Question({ at, of, title, hint }: { at?: number; of?: number; title: string; hint?: string }) {
  const brand = useBrand();
  return (
    <View style={{ gap: space.lg }}>
      {at && of ? (
        <View accessible accessibilityRole="progressbar" accessibilityLabel={t('manage.guided.flow.step', { at, of })} style={{ flexDirection: 'row', gap: space.xs }}>
          {Array.from({ length: of }, (_, i) => (
            <View key={i} style={{ flex: 1, height: space.sm, borderRadius: radius.full, backgroundColor: i < at ? brand.selected : colors.fill }} />
          ))}
        </View>
      ) : null}
      <View style={{ gap: space.xs }}>
        <ThemedText variant="displaySmall" accessibilityRole="header" aria-level={1}>
          {title}
        </ThemedText>
        {hint ? <ThemedText tone="secondaryLabel">{hint}</ThemedText> : null}
      </View>
    </View>
  );
}

/**
 * The end of a flow of several steps (docs/design/README.md, 2026-11-26 decision 5): it worked, and the one thing that
 * makes it worth more. While we still check a Place's first entries it says that instead.
 */
export function End({ org, kind, id, title, pending }: { org: string; kind: 'event' | 'deal'; id: string; title: string; pending: boolean }) {
  const router = useRouter();
  const share = useShareLink();
  const e = (key: string) => t(`manage.guided.end.${key}`);
  const at = `${pending ? 'pending' : 'live'}.${kind}`;
  // The flow's page makes room, so "back" never leads into a form that is done.
  const go = (path: string) => () => router.replace(`/manage/${org}${path}` as Href);
  // The one editor for just the picture; this page waits under it.
  const picture = () => router.push(factHref('event', id, 'picture'));
  return (
    <Page title={t(`manage.guided.${kind}.title`)}>
      <View style={{ alignItems: 'center', gap: space.md, paddingTop: space.xl }}>
        <Illustration name="cheering-blob" />
        <ThemedText variant="displayMedium" accessibilityRole="header" aria-level={1} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
          {e(`${at}.title`)}
        </ThemedText>
        <ThemedText tone="secondaryLabel" style={{ textAlign: 'center' }}>
          {e(`${at}.body`)}
        </ThemedText>
      </View>
      <View style={{ gap: space.sm, width: '100%', maxWidth: manageLayout.list, alignSelf: 'center' }}>
        {kind === 'deal' ? (
          <Button label={e('check')} onPress={go('/bar')} />
        ) : pending ? (
          <Button icon="image" label={e('more')} onPress={picture} />
        ) : (
          <>
            <Button icon="share" label={e('share')} onPress={() => void share(`/e/${id}`, title)} />
            <Button variant="tonal" icon="image" label={e('more')} onPress={picture} />
          </>
        )}
        <Button variant="plain" label={t('manage.guided.done')} onPress={go('')} />
      </View>
    </Page>
  );
}
