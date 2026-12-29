// An opened Place in Akquise (docs/tech/OUTREACH.md "The admin: Akquise", mock-up outreach-2 section 3): where it
// stands as cells, its link and QR code, its mail, our note and the log, and the one next step in the pinned bar. A view: the
// data and what a tap does come in as props (outreach.tsx holds the queries and mutations).
import { useState } from 'react';

import { Button } from '@/components/button';
import { ButtonMenu } from '@/components/button-menu';
import { ListRow, Section, ThumbIcon } from '@/components/form';
import { Appear } from '@/components/motion';
import { StubTile } from '@/components/stub-tile';
import { Thumb } from '@/components/thumb';
import { useToast } from '@/components/toast';
import { categoryColors } from '@/constants/theme';
import { useRowAction } from '@/hooks/use-row-action';
import { t } from '@/i18n';
import { formatDate, formatDay, formatDayOfMonth, formatStamp } from '@/utils/format';
import { copyLink } from '@/utils/share';

import { AddRow, Block } from '../page';
import { Fact, Facts } from '../tile';
import { TextSheet } from './actions';
import { category } from './inbox/kit';
import { claimPath, shownLink, stageBadge } from './outreach-kit';
import { actionOf, type OutreachDetail, type OutreachPlace, type Way } from './outreach-model';
import { ApproachSheet, QrSheet, RecordSheet, type OutreachMail } from './outreach-sheets';
import { Dock, dots, PaneHead } from './panes';
import { useOpenThing } from './thing';

const o = (key: string, options?: Record<string, unknown>) => t(`manage.outreach.${key}`, options);
// The stub of a log row wears what happened: an answer its colour, everything else ours.
const LOG_FAMILY: Record<string, 'green' | 'orange'> = { yes: 'green', no: 'orange', withdrawn: 'orange' };

type OutreachPaneProps = {
  place: OutreachPlace;
  detail: OutreachDetail;
  /** The signed-in admin's first name, for the texts. */
  me: string;
  /** We approached the Place this way. */
  onAsked: (way: Way) => Promise<unknown>;
  /** The mail written in the sheet: sent, kept as the Place's conversation, and the Place counts as asked. */
  onMail: (mail: OutreachMail) => Promise<unknown>;
  /** An answer that came outside the page. */
  onRecord: (answer: { yes: boolean; signer?: string; note: string }) => Promise<unknown>;
  /** Our notes and the anchor mark; only the fields given change. */
  onKeep: (fields: { person?: string; note?: string; anchor?: boolean; email?: string }) => Promise<unknown>;
};

/** The pane (desk) and the pushed page (phone) of one Place. */
export function OutreachPaneView({ place, detail, me, onAsked, onMail, onRecord, onKeep }: OutreachPaneProps) {
  const toast = useToast();
  const act = useRowAction();
  const open = useOpenThing();
  const [sheet, setSheet] = useState<'approach' | 'qr' | 'yes' | 'no' | 'person' | 'note' | 'email'>();
  const close = () => setSheet(undefined);
  const { code } = detail;
  const action = actionOf(place.stage);
  const approach = () => setSheet('approach');
  const answered = place.answeredAt ? formatDate(place.answeredAt) : '';
  const linkState = place.stage === 'open' || place.stage === 'asked' ? (place.openedAt ? o('linkState.opened', { date: formatDate(place.openedAt) }) : o('linkState.fresh')) : o(`linkState.${place.stage}`);

  return (
    <>
      <PaneHead
        leading={<Thumb image={place.image} kind="place" seed={place.placeId} categories={place.category ? [place.category] : []} />}
        title={place.name}
        line={dots(place.category && category(place.category), place.address, place.anchor && o('anchor'))}
        badge={place.stage === 'yes' ? { label: o('stage.yes'), tone: 'live' } : stageBadge(place)}
      />

      <Block title={o('where')}>
        <Facts>
          {place.answer === 'yes' ? (
            <Fact label={o('cell.pictures')} value={o('cell.released', { date: answered })} origin={detail.via === 'admin' ? o('cell.byHand') : undefined} />
          ) : place.answer === 'no' ? (
            <Fact label={o('cell.pictures')} value={o('cell.refused', { date: answered })} icon="eyeOff" origin={detail.via === 'admin' ? o('cell.byHand') : undefined} />
          ) : place.hasAccount || !action ? (
            <Fact label={o('cell.pictures')} value={o('cell.covered')} />
          ) : (
            <Fact label={o('cell.pictures')} value={o(`action.${action}`)} state="missing" onPress={code ? approach : undefined} />
          )}
          {place.answer === 'yes' && place.signer ? <Fact label={o('cell.from')} value={place.signer} origin={detail.version ? o('cell.version', { n: detail.version }) : undefined} /> : null}
          {detail.photographer ? <Fact label={o('cell.photographer')} value={detail.photographer} icon="image" /> : null}
          {place.hasAccount ? (
            <Fact label={o('cell.account')} value={o('cell.accountYes')} />
          ) : place.stage === 'yes' ? (
            <Fact label={o('cell.account')} value={o('cell.invite')} state="missing" onPress={code ? approach : undefined} />
          ) : (
            <Fact label={o('cell.account')} value={o('cell.accountNo')} icon="account" />
          )}
          <Fact label={o('cell.events')} value={String(place.events)} icon="calendar" />
          <Fact label={o('cell.person')} value={detail.person ?? o('cell.enter')} state={detail.person ? 'ok' : 'missing'} onPress={() => setSheet('person')} />
          <Fact label={o('cell.mail')} value={detail.email ?? o('cell.enter')} state={detail.email ? 'ok' : 'missing'} onPress={() => setSheet('email')} />
        </Facts>
        {detail.picturesOff ? (
          <Appear>
            <Section>
              <ListRow leading={<ThumbIcon icon="eyeOff" />} title={o('picturesOff')} subtitle={o('picturesOffHint')} />
            </Section>
          </Appear>
        ) : null}
      </Block>

      {/* The code is made the first time the Place is opened: until then there is no address to show. */}
      {code ? (
        <Block title={o('link')}>
          <Section>
            <ListRow
              leading={<ThumbIcon icon="link" />}
              title={shownLink(code)}
              subtitle={linkState}
              accessory="copy"
              accessibilityLabel={`${o('copy')}: ${shownLink(code)}`}
              onPress={async () => toast.show(t((await copyLink(claimPath(code))) ? 'action.copied' : 'action.copyFailed'))}
            />
            <ListRow leading={<ThumbIcon icon="qr" />} title={o('qr')} subtitle={o('qrHint')} onPress={() => setSheet('qr')} />
          </Section>
        </Block>
      ) : null}

      {/* The conversation with the address we write to: our mails and their answers, read and answered in Nachrichten. */}
      {detail.mail ? (
        <Block title={o('mail.title')}>
          <Section>
            <ListRow
              leading={<ThumbIcon icon="mail" />}
              title={detail.mail.text}
              titleLines={2}
              subtitle={dots(o(detail.mail.fromThem ? 'mail.theirs' : 'mail.ours'), formatStamp(detail.mail.at))}
              badge={detail.mail.unread > 0 ? { label: o('mail.fresh'), tone: 'alert' } : undefined}
              accessibilityRole="link"
              onPress={() => open({ kind: 'thread', id: detail.mail!.threadId, title: place.name })}
            />
          </Section>
        </Block>
      ) : null}

      <Block title={o('log')} hint={detail.log.length || detail.note ? undefined : o('logEmpty')}>
        <Section>
          {detail.note ? <ListRow leading={<ThumbIcon icon="edit" />} title={o('note')} subtitle={detail.note} onPress={() => setSheet('note')} /> : null}
          {detail.log.map((e) => (
            <ListRow
              key={`${e.at}:${e.what}`}
              leading={<StubTile caption={formatDay(e.at)} big={formatDayOfMonth(e.at)} color={categoryColors[LOG_FAMILY[e.what] ?? 'blue'].soft} />}
              title={o(`what.${e.what}`, { defaultValue: e.what })}
              subtitle={dots(formatStamp(e.at), e.byAdmin && o('byAdmin'), e.note)}
            />
          ))}
          {detail.note ? null : <AddRow label={o('noteAdd')} onPress={() => setSheet('note')} />}
        </Section>
      </Block>

      <Dock main={action ? <Button icon="send" label={o(`action.${action}`)} disabled={!code} onPress={approach} /> : undefined}>
        <ButtonMenu
          icon="more"
          label={o('more', { name: place.name })}
          items={[
            { title: o('menu.yes'), icon: 'check', onPress: () => setSheet('yes') },
            { title: o('menu.no'), icon: 'close', onPress: () => setSheet('no') },
            {
              title: o(place.anchor ? 'menu.unanchor' : 'menu.anchor'),
              icon: place.anchor ? 'kept' : 'keep',
              onPress: () => void act(() => onKeep({ anchor: !place.anchor }), o(place.anchor ? 'unanchored' : 'anchored', { name: place.name })),
            },
          ]}
        />
      </Dock>

      {sheet === 'approach' && code ? <ApproachSheet place={place} code={code} me={me} email={detail.email} onAsked={onAsked} onMail={onMail} onClose={close} /> : null}
      {sheet === 'qr' && code ? <QrSheet place={place} code={code} onClose={close} /> : null}
      {sheet === 'yes' || sheet === 'no' ? <RecordSheet key={sheet} yes={sheet === 'yes'} name={place.name} onRecord={(answer) => onRecord({ yes: sheet === 'yes', ...answer })} onClose={close} /> : null}
      {sheet === 'person' ? <TextSheet field={{ label: o('cell.person'), hint: o('personHint'), maxLength: 80 }} stored={detail.person ?? ''} save={(person) => onKeep({ person: person.trim() })} onClose={close} /> : null}
      {sheet === 'email' ? <TextSheet field={{ label: o('cell.mail'), hint: o('mail.hint'), maxLength: 254 }} stored={detail.email ?? ''} save={(email) => onKeep({ email: email.trim() })} onClose={close} /> : null}
      {sheet === 'note' ? <TextSheet field={{ label: o(detail.note ? 'noteEdit' : 'noteAdd'), hint: o('noteHint'), multiline: true, maxLength: 500 }} stored={detail.note ?? ''} save={(note) => onKeep({ note: note.trim() })} onClose={close} /> : null}
    </>
  );
}
