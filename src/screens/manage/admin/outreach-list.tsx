// Akquise's list (docs/tech/OUTREACH.md "The admin: Akquise", mock-up outreach-2 section 3): how far we are, the
// stages as chips, and "Heute dran" or everyone of the picked stage. A view: the data comes in as props.
import { View } from 'react-native';

import { Chip } from '@/components/chip';
import { Section } from '@/components/form';
import { Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';

import { Block, Thumb } from '../page';
import { lastLine, Meter, stageBadge } from './outreach-kit';
import { rowsOf, STAGES, type OutreachList, type OutreachPlace, type Stage } from './outreach-model';
import { ItemRow, MoreRow, StaggerRow, useShown } from './panes';

const o = (key: string, options?: Record<string, unknown>) => t(`manage.outreach.${key}`, options);

export type OutreachListProps = {
  data: OutreachList;
  /** The picked chip; none: "Heute dran". */
  stage?: Stage;
  onStage: (stage: Stage | undefined) => void;
  /** The Place that is open beside the list (desk). */
  selected?: string;
  onOpen: (placeId: string) => void;
  /** The clock the list was asked with: "vor 2 Tagen" is counted from it. */
  now: number;
};

/** The rows of one stage or of today. Keyed by the stage, so a new pick starts at the top again. */
function Rows({ rows, selected, onOpen, now }: { rows: OutreachPlace[] } & Pick<OutreachListProps, 'selected' | 'onOpen' | 'now'>) {
  // A city has a few hundred Places: only the first ones mount.
  const { shown, rest, more } = useShown(rows);
  return (
    <Section>
      {shown.map((p, i) => (
        <StaggerRow key={p.placeId} index={i}>
          <ItemRow
            thumb={<Thumb image={p.image} kind="place" seed={p.placeId} categories={p.category ? [p.category] : []} />}
            title={p.name}
            subtitle={lastLine(p, now)}
            badges={[stageBadge(p)]}
            selected={p.placeId === selected}
            onPress={() => onOpen(p.placeId)}
          />
        </StaggerRow>
      ))}
      {rest > 0 ? <MoreRow key="more" rest={rest} onPress={more} /> : null}
    </Section>
  );
}

/** What stands under the title of /manage/admin/outreach. */
export function OutreachListView({ data, stage, onStage, selected, onOpen, now }: OutreachListProps) {
  const { counts } = data;
  const line = o('line', { yes: counts.yes + counts.account, all: data.places.length, account: counts.account });
  const rows = rowsOf(data.places, data.today, stage);
  const list = <Rows key={stage ?? 'today'} rows={rows} selected={selected} onOpen={onOpen} now={now} />;
  return (
    <>
      <View style={{ gap: space.sm }}>
        <Swap id={line}>
          <ThemedText tone="secondaryLabel">{line}</ThemedText>
        </Swap>
        {/* The sentence above says the same: the bar is not read out a second time. */}
        <Meter value={data.places.length ? (counts.yes + counts.account) / data.places.length : 0} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {STAGES.map((s) => (
          <Chip key={s} label={`${o(`stage.${s}`)} ${counts[s]}`} selected={stage === s} onPress={() => onStage(stage === s ? undefined : s)} />
        ))}
      </View>
      {rows.length === 0 ? (
        stage ? (
          <Message icon="calm-blob" title={o(`empty.${stage}`)} />
        ) : (
          <Message icon="cheering-blob" title={o('todayEmpty')} body={o('todayEmptyBody')} />
        )
      ) : stage ? (
        list
      ) : (
        <Block title={o('today')} hint={o('todayHint')}>
          {list}
        </Block>
      )}
    </>
  );
}
