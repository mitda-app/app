// Akquise's sheets (docs/tech/OUTREACH.md "The admin: Akquise"): the one sheet to approach a Place (with the mail
// written in it), the QR code alone, and an answer that came outside the page. Views: the data and what a tap does come in as props.
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Field, ListRow, Section } from '@/components/form';
import { Appear, Swap } from '@/components/motion';
import { QrCode } from '@/components/qr-code';
import { RouteSheet } from '@/components/route-sheet';
import { Segmented } from '@/components/segmented';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { formatDayLong } from '@/utils/format';
import { publicUrl } from '@/utils/share';

import { LookSwitch, MailBody, MailPreview } from './mail-editor';
import { claimPath, shownLink, Steps } from './outreach-kit';
import { noteOk, signerOk, textKey, WAYS, type OutreachPlace, type Way } from './outreach-model';
import { ThumbIcon } from './panes';

const o = (key: string, options?: Record<string, unknown>) => t(`manage.outreach.${key}`, options);
const WAY_ICON = { visit: 'walk', post: 'print', reply: 'replies', mail: 'mail' } as const;

/** A mail to the Place as the sheet sends it (convex/outreach.ts `mail`). */
export type OutreachMail = { email: string; subject: string; body: string; plain: boolean };

/** What we say or write to this Place on this way, by where it stands. `me`: the admin's first name. A mail carries the whole address, so it is a link there. */
export function outreachText(place: OutreachPlace, way: Way, code: string, me: string) {
  const next = place.nextEvent;
  return o(`text.${textKey(place.stage, way, !!next)}`, { me, place: place.name, event: next?.title, day: next ? formatDayLong(next.startsAt) : undefined, link: way === 'mail' ? publicUrl(claimPath(code)) : shownLink(code) });
}

/** The Place's page as a QR code, and its answer under it as soon as it is given (the list is live). */
function Scan({ place, code }: { place: OutreachPlace; code: string }) {
  return (
    <>
      <QrCode value={publicUrl(claimPath(code))} label={o('qrLabel', { link: shownLink(code) })} />
      {place.answer ? (
        <Appear>
          <Section>
            {place.answer === 'yes' ? (
              <ListRow leading={<ThumbIcon icon="check" family="green" />} title={place.signer ? o('sheet.answerYes', { name: place.signer }) : o('last.yesPlain')} badge={{ label: o('stage.yes'), tone: 'live' }} />
            ) : (
              <ListRow leading={<ThumbIcon icon="close" family="orange" />} title={o('sheet.answerNo')} subtitle={o('sheet.answerNoHint')} />
            )}
          </Section>
        </Appear>
      ) : null}
    </>
  );
}

/** A text to say or to copy, as one quiet box. */
function Words({ title, text }: { title?: string; text: string }) {
  return (
    <Card>
      {title ? (
        <ThemedText variant="caption" tone="secondaryLabel">
          {title}
        </ThemedText>
      ) : null}
      <ThemedText selectable>{text}</ThemedText>
    </Card>
  );
}

/**
 * The one sheet behind "Ansprechen", "Nachfassen" and "Zum Konto einladen". Step 1: the way, four rows. Step 2: what
 * to say with the QR code, the text to copy, or the mail: address, subject and the suggested text, all to rewrite,
 * with its preview behind "Vorschau". Finishing step 2 marks the Place as asked (`onAsked`, or `onMail`, which also
 * sends) and closes. `email`: the address the Place's case already holds.
 */
export function ApproachSheet({
  place,
  code,
  me,
  email,
  onAsked,
  onMail,
  onClose,
}: {
  place: OutreachPlace;
  code: string;
  me: string;
  email: string | null;
  onAsked: (way: Way) => Promise<unknown>;
  onMail: (mail: OutreachMail) => Promise<unknown>;
  onClose: () => void;
}) {
  const [way, setWay] = useState<Way>();
  // The mail being written: seeded with the suggestion when the way is picked, the person's own from then on.
  const [mail, setMail] = useState<OutreachMail>({ email: email ?? '', subject: '', body: '', plain: true });
  const [tab, setTab] = useState<'write' | 'see'>('write');
  const { busy, error, run } = useRun();
  const text = way ? outreachText(place, way, code, me) : '';
  const pick = (w: Way) => {
    if (w === 'mail' && !mail.body) setMail({ ...mail, subject: o('sheet.mailSubject', { name: place.name }), body: outreachText(place, 'mail', code, me) });
    setWay(w);
  };
  const finish = async () => {
    if (!way) return;
    const done = await run(
      async () => {
        if (way === 'mail') return void (await onMail(mail));
        if (way !== 'visit') await Clipboard.setStringAsync(text);
        await onAsked(way);
      },
      o(way === 'mail' ? 'sheet.mailSent' : 'sheet.asked', { name: place.name }),
    );
    if (done) onClose();
  };
  const action =
    way === 'mail' ? (
      <Button icon="send" label={o(busy ? 'sheet.mailSending' : 'sheet.mailSend')} busy={busy} disabled={!mail.email.trim() || !mail.subject.trim() || !mail.body.trim()} onPress={finish} />
    ) : way ? (
      <Button icon={way === 'visit' ? undefined : 'copy'} label={o(way === 'visit' ? 'sheet.done' : 'sheet.copy')} busy={busy} onPress={finish} />
    ) : undefined;
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={!way ? o('sheet.how') : way === 'visit' ? o('sheet.visitTitle', { name: place.name }) : way === 'post' ? o('sheet.postTitle') : o(`sheet.${way}Title`, { name: place.name })}
        body={!way ? o('sheet.howBody') : o(`sheet.${way}Body`)}
        onBack={way ? () => setWay(undefined) : undefined}
        status={way ? { text: error, error: true } : undefined}
        actions={action}
        // The mail's text grows while it is written: the sheet is tall from the start and never turns mid-word.
        grows={way === 'mail'}
        footnote={!way || way === 'mail' ? o('sheet.law') : undefined}>
        <Steps step={way ? 1 : 0} />
        <Swap id={way ?? 'how'} style={{ gap: space.md }}>
          {!way ? (
            <Section>
              {WAYS.map((w) => (
                <ListRow key={w} leading={<ThumbIcon icon={WAY_ICON[w]} />} title={o(`way.${w}`)} subtitle={o(`wayHint.${w}`)} onPress={() => pick(w)} />
              ))}
            </Section>
          ) : way === 'mail' ? (
            <>
              <Segmented
                options={[
                  { value: 'write', label: t('manage.talk.mail.write') },
                  { value: 'see', label: t('manage.talk.mail.see') },
                ]}
                value={tab}
                onChange={setTab}
              />
              <Swap id={tab} style={{ gap: space.md }}>
                {tab === 'write' ? (
                  <MailBody
                    value={mail.body}
                    onChange={(body) => setMail({ ...mail, body })}
                    label={t('manage.talk.newMail.body')}
                    rows={6}
                    head={[
                      <Field key="to" bare label={t('manage.talk.newMail.to')} value={mail.email} onChangeText={(email) => setMail({ ...mail, email })} placeholder={t('manage.talk.newMail.toPlaceholder')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" maxLength={254} />,
                      <Field key="subject" bare label={t('manage.talk.newMail.subject')} value={mail.subject} onChangeText={(subject) => setMail({ ...mail, subject })} autoCapitalize="sentences" maxLength={200} />,
                    ]}
                  />
                ) : (
                  <>
                    <LookSwitch plain={mail.plain} onChange={(plain) => setMail({ ...mail, plain })} />
                    <MailPreview subject={mail.subject} body={mail.body} plain={mail.plain} me={me} />
                  </>
                )}
              </Swap>
            </>
          ) : way === 'visit' ? (
            <>
              <Words title={o('sheet.say')} text={text} />
              <Scan place={place} code={code} />
            </>
          ) : (
            <Words text={text} />
          )}
        </Swap>
      </Sheet>
    </RouteSheet>
  );
}

/** "QR-Code zeigen": the code alone, for a Place that is asked already. The answer arrives under it. */
export function QrSheet({ place, code, onClose }: { place: OutreachPlace; code: string; onClose: () => void }) {
  return (
    <RouteSheet onClose={onClose}>
      <Sheet title={o('sheet.visitTitle', { name: place.name })} body={o('sheet.visitBody')} actions={<Button label={o('sheet.done')} onPress={onClose} />}>
        <Scan place={place} code={code} />
      </Sheet>
    </RouteSheet>
  );
}

/**
 * "Ja eintragen" / "Nein eintragen": an answer that came by letter or in a talk. The note says where the proof lies;
 * a yes needs who gave it. The button says what happens.
 */
export function RecordSheet({ yes, name, onRecord, onClose }: { yes: boolean; name: string; onRecord: (answer: { signer?: string; note: string }) => Promise<unknown>; onClose: () => void }) {
  const [signer, setSigner] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, run, fail } = useRun();
  const submit = async () => {
    if (yes && !signerOk(signer)) return fail(o('record.badName'));
    if (!noteOk(note)) return fail(o('record.badNote'));
    if (await run(() => onRecord({ signer: yes ? signer.trim() : undefined, note: note.trim() }), o(yes ? 'record.yesDone' : 'record.noDone', { name }))) onClose();
  };
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={o(yes ? 'record.yesTitle' : 'record.noTitle', { name })}
        body={o('record.body')}
        status={{ text: error, error: true }}
        actions={<Button label={o(yes ? 'menu.yes' : 'menu.no')} busy={busy} onPress={submit} />}
        footnote={yes ? undefined : o('record.noHint')}>
        <Section>
          {yes ? <Field label={o('record.signer')} hint={o('record.signerHint')} value={signer} onChangeText={setSigner} maxLength={80} /> : null}
          <Field label={o('record.proof')} hint={o('record.proofHint')} value={note} onChangeText={setNote} multiline maxLength={300} />
        </Section>
      </Sheet>
    </RouteSheet>
  );
}
