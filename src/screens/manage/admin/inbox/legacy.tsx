// The old queue's decision block and card group, kept only for Funde (../finds.tsx): its new events are decided the
// way the queue decided them. The inbox itself uses ./cards.tsx. Move finds onto the inbox cards, then delete this.
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactElement, type ReactNode } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { Appear } from '@/components/motion';
import { pageContent } from '@/components/page';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';

import { Actions } from '../../page';
import { ReasonSheet, useRowAction } from '../actions';
import { useWide, type Line } from '../panes';

const REJECT_REASONS = (['wrongInfo', 'unclear', 'badPicture', 'duplicate', 'notAllowed'] as const).map((k) => t(`manage.admin.reasons.${k}`));

/**
 * Facts under a preview and the decisions. Owns its reason sheet and its feedback. `approved`: the toast; `gate`: a
 * question before approving (it calls `go` to go ahead); `more`: buttons between "edit" and "reject"; `presets`: the
 * reasons offered.
 */
export function Decide({
  facts = [],
  approve,
  approved = t('manage.admin.approved'),
  gate,
  reject,
  discard,
  presets = REJECT_REASONS,
  edit,
  more,
  children,
}: {
  facts?: Line[];
  approve: () => Promise<unknown>;
  approved?: string;
  gate?: (go: () => void) => void;
  reject: (reason: string | undefined) => Promise<unknown>;
  /** A found event is discarded, not rejected: this sheet replaces the reason sheet (`DiscardSheet`). */
  discard?: (close: () => void) => ReactNode;
  presets?: string[];
  edit?: string;
  more?: ReactNode;
  children?: ReactNode;
}) {
  const router = useRouter();
  const run = useRowAction();
  const [asking, setAsking] = useState(false);
  const shown = facts.filter(Boolean);
  const go = () => run(approve, approved);
  return (
    <View style={{ gap: space.md }}>
      {children}
      {shown.length > 0 ? (
        <ThemedText variant="subhead" tone="secondaryLabel" style={{ paddingHorizontal: space.xs }}>
          {shown.join('\n')}
        </ThemedText>
      ) : null}
      <Actions>
        <Button variant="tonal" icon="check" label={t('manage.admin.approve')} style={{ flexGrow: 1 }} onPress={() => (gate ? gate(go) : go())} />
        {edit ? <Button variant="tonal" icon="edit" label={t('manage.admin.edit')} style={{ flexGrow: 1 }} onPress={() => router.push(edit as Href)} /> : null}
        {more}
        <Button variant="plain" tone="destructive" label={discard ? t('manage.admin.finds.discard.action') : t('manage.admin.reject')} style={{ flexGrow: 1 }} onPress={() => setAsking(true)} />
      </Actions>
      {asking && discard ? (
        discard(() => setAsking(false))
      ) : asking ? (
        <ReasonSheet
          title={t('manage.admin.rejectTitle')}
          presets={presets}
          action={t('manage.admin.reject')}
          onClose={() => setAsking(false)}
          onSubmit={(reason) => {
            setAsking(false);
            run(() => reject(reason), t('manage.admin.rejected'));
          }}
        />
      ) : null}
    </View>
  );
}

export function Group({ title, children }: { title: string; children: ReactElement[] }) {
  const wide = useWide();
  if (children.length === 0) return null;
  return (
    // The last card decided: the group fades out, the groups below glide up.
    <Appear style={{ gap: space.md }}>
      <SectionHeader title={`${title} (${children.length})`} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: pageContent.gap }}>
        {children.map((child) => (
          // Keyed by the item, so a decided card fades out and the rest slide up.
          <Appear key={child.key} style={{ flexGrow: 1, flexBasis: wide ? '45%' : '100%', maxWidth: wide ? '50%' : '100%' }}>
            {child}
          </Appear>
        ))}
      </View>
    </Appear>
  );
}
