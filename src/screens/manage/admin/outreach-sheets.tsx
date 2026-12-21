// Akquise's sheets (docs/tech/OUTREACH.md "The admin: Akquise"): the one sheet to approach a Place, the QR code alone,
// and an answer that came outside the page. Views: the data and what a tap does come in as props.
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Field, ListRow, Section } from '@/components/form';
import { Appear, Swap } from '@/components/motion';
import { QrCode } from '@/components/qr-code';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { formatDayLong } from '@/utils/format';
import { publicUrl } from '@/utils/share';

import { claimPath, shownLink, Steps } from './outreach-kit';
import { noteOk, signerOk, textKey, WAYS, type OutreachPlace, type Way } from './outreach-model';
import { ThumbIcon } from './panes';

const o = (key: string, options?: Record<string, unknown>) => t(`manage.outreach.${key}`, options);
const WAY_ICON = { visit: 'walk', post: 'mail', reply: 'replies' } as const;

/** What we say or write to this Place on this way, by where it stands. `me`: the admin's first name. */
export function outreachText(place: OutreachPlace, way: Way, code: string, me: string) {
  const next = place.nextEvent;
  return o(`text.${textKey(place.stage, way, !!next)}`, { me, place: place.name, event: next?.title, day: next ? formatDayLong(next.startsAt) : undefined, link: shownLink(code) });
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
 * The one sheet behind "Ansprechen", "Nachfassen" and "Zum Konto einladen". Step 1: the way, three rows (nothing
 * unasked and electronic: § 7 UWG). Step 2: what to say with the QR code, or the text to copy. Finishing step 2 marks
 * the Place as asked (`onAsked`) and closes; nothing is sent from here.
 */
export function ApproachSheet({ place, code, me, onAsked, onClose }: { place: OutreachPlace; code: string; me: string; onAsked: (way: Way) => Promise<unknown>; onClose: () => void }) {
  const [way, setWay] = useState<Way>();
  const { busy, error, run } = useRun();
  const text = way ? outreachText(place, way, code, me) : '';
  const finish = async () => {
    if (!way) return;
    const done = await run(async () => {
      if (way !== 'visit') await Clipboard.setStringAsync(text);
      await onAsked(way);
    }, o('sheet.asked', { name: place.name }));
    if (done) onClose();
  };
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={!way ? o('sheet.how') : way === 'visit' ? o('sheet.visitTitle', { name: place.name }) : way === 'post' ? o('sheet.postTitle') : o('sheet.replyTitle', { name: place.name })}
        body={!way ? o('sheet.howBody') : o(`sheet.${way}Body`)}
        onBack={way ? () => setWay(undefined) : undefined}
        status={way ? { text: error, error: true } : undefined}
        actions={way ? <Button icon={way === 'visit' ? undefined : 'copy'} label={o(way === 'visit' ? 'sheet.done' : 'sheet.copy')} busy={busy} onPress={finish} /> : undefined}
        footnote={way ? undefined : o('sheet.law')}>
        <Steps step={way ? 1 : 0} />
        <Swap id={way ?? 'how'} style={{ gap: space.md }}>
          {!way ? (
            <Section>
              {WAYS.map((w) => (
                <ListRow key={w} leading={<ThumbIcon icon={WAY_ICON[w]} />} title={o(`way.${w}`)} subtitle={o(`wayHint.${w}`)} onPress={() => setWay(w)} />
              ))}
            </Section>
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
