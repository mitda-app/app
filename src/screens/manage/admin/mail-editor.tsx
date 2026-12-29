// What every place we write a mail from shares (docs/tech/MAIL.md "Formatting", mock-up mail-composer.html): the text
// with its toolbar of marks, and the mail as it arrives. "Neue Mail" (new-mail.tsx) and Akquise's sheet use both.
import { useId, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { InputAccessoryView, StyleSheet, View, type TextInput } from 'react-native';

import { CONTACT, conversationMail } from '@convex/lib/mail';
import { blocksOf, mark, textOf, type Mark, type Selection } from '@convex/lib/marks';
import { BODY_MAX } from '@convex/lib/reply';
import { cardSurface } from '@/components/card';
import { Field, ListRow, Section, ThumbIcon } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { Segmented } from '@/components/segmented';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { brandSurface, colors, radius, space, type icons } from '@/constants/theme';
import { t } from '@/i18n';

import { RichMail } from '../thread/view';

const m = (key: string) => t(`manage.talk.mail.${key}`);
const MARKS: [Mark, keyof typeof icons][] = [
  ['bold', 'bold'],
  ['italic', 'italic'],
  ['link', 'link'],
  ['list', 'list'],
  ['numbered', 'listNumbered'],
  ['heading', 'heading'],
  ['quote', 'quote'],
];

// The marks stay in reach while the letter runs on (owner, 2026-12-21). Web: the bar sticks to the top of the
// scrolling page or sheet. iOS: it rides on the keyboard, the system's place for a text's tools.
// shortcut: Android has neither; there the bar leads the letter and scrolls with it, until someone writes long mails on Android.
const os = process.env.EXPO_OS;
const pinned = os === 'web' ? ({ position: 'sticky', top: space.sm, zIndex: 1 } as object) : null;

/**
 * A mail's letter: the marks as a bar of buttons over one surface with the letter's head (`head`: the rows before the
 * text, "An" and "Betreff") and the text, which grows with every line. A button puts its mark around the selection
 * (convex/lib/marks.ts `mark`) and the cursor goes back into the text; on the web Ctrl/⌘+B and +I do the same. The
 * bar stays in reach (`pinned` above). It stands outside the surface: a surface clips, and what is clipped cannot stick.
 */
export function MailBody({
  value,
  onChange,
  label,
  placeholder,
  rows = 8,
  head,
  footer,
}: {
  value: string;
  onChange: (text: string) => void;
  label: string;
  placeholder?: string;
  rows?: number;
  /** The rows above the text, each with a `key`. */
  head?: ReactNode[];
  /** The line under the letter. */
  footer?: string;
}) {
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const accessory = useId();
  const at = useRef<Selection>({ start: value.length, end: value.length });
  // The selection we set after a mark, until the person moves it or types.
  const [put, setPut] = useState<Selection>();
  const apply = (kind: Mark) => {
    const next = mark(value, at.current, kind, m('word'));
    at.current = next.selection;
    setPut(next.selection);
    onChange(next.text);
    input.current?.focus();
  };
  const marks = MARKS.map(([kind, icon]) => <IconButton key={kind} variant="plain" icon={icon} label={m(`marks.${kind}`)} onPress={() => apply(kind)} />);
  return (
    <View style={{ gap: space.sm }}>
      {os === 'ios' ? (
        <InputAccessoryView nativeID={accessory} backgroundColor={colors.background}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator }}>{marks}</View>
        </InputAccessoryView>
      ) : (
        <View style={[{ alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.xs, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.fill }, pinned]}>{marks}</View>
      )}
      <Section footer={footer}>
        {head}
        <Field
          key="body"
          bare
          hideLabel
          multiline
          rows={rows}
          label={label}
          placeholder={placeholder}
          value={value}
          maxLength={BODY_MAX}
          inputRef={input}
          onChangeText={(text) => {
            setPut(undefined);
            onChange(text);
          }}
          inputProps={{
            inputAccessoryViewID: os === 'ios' ? accessory : undefined,
            selection: put,
            onSelectionChange: (e) => {
              const now = e.nativeEvent.selection;
              at.current = now;
              if (put && (put.start !== now.start || put.end !== now.end)) setPut(undefined);
            },
            onKeyPress: (e) => {
              const key = e.nativeEvent as unknown as { key: string; ctrlKey?: boolean; metaKey?: boolean };
              if (!(key.ctrlKey || key.metaKey) || (key.key !== 'b' && key.key !== 'i')) return;
              e.preventDefault();
              apply(key.key === 'b' ? 'bold' : 'italic');
            },
          }}
        />
      </Section>
    </View>
  );
}

/** The mail's look, for the preview and the send: the plain letter or the poster mail (docs/tech/MAIL.md). */
export function LookSwitch({ plain, onChange }: { plain: boolean; onChange: (plain: boolean) => void }) {
  return (
    <Segmented
      options={[
        { value: 'plain', label: m('look.plain') },
        { value: 'styled', label: m('look.styled') },
      ]}
      value={plain ? 'plain' : 'styled'}
      onChange={(look) => onChange(look === 'plain')}
    />
  );
}

/**
 * The mail as it arrives, while it is written: its line in an inbox, then the letter (`plain`) or the poster mail,
 * with the words the server sends (convex/lib/mail.ts `conversationMail`: one source for both). German: an address
 * without an account reads German (docs/tech/MAIL.md "Language").
 * shortcut: drawn with the app's own parts on the app's surface, not the mail's HTML; fonts and exact spacing differ.
 */
export function MailPreview({ subject, body, plain, me }: { subject: string; body: string; plain: boolean; /** The writer's first name, for the letter's signature. */ me?: string }) {
  const blocks = blocksOf(body.trim());
  const words = textOf(blocks);
  const mail = conversationMail({ body: words, summary: '', photos: 0, replyByMail: true, contact: true, venue: false, plain, writer: me, rich: blocks, first: true }, 'de');
  return (
    <View style={{ gap: space.sm }}>
      <Section>
        <ListRow leading={<ThumbIcon icon="mail" />} meta="mitda" title={subject.trim() || m('noSubject')} subtitle={words.split('\n')[0] || undefined} titleLines={1} />
      </Section>
      <View style={cardSurface}>
        {plain ? null : (
          <OnSoft.Provider value>
            <View style={{ backgroundColor: brandSurface.flamingo, padding: space.lg, paddingTop: space.xl, gap: space.lg }}>
              <ThemedText variant="displayStub">mitda</ThemedText>
              <ThemedText variant="displaySmall">{mail.title}</ThemedText>
            </View>
          </OnSoft.Provider>
        )}
        <View style={{ padding: space.lg, gap: space.md }}>
          {blocks.length ? <RichMail blocks={blocks} /> : <ThemedText tone="tertiaryLabel">{m('previewEmpty')}</ThemedText>}
          {mail.after?.map((line) =>
            typeof line === 'string' ? (
              <ThemedText key={line} variant="subhead" tone="secondaryLabel">
                {line}
              </ThemedText>
            ) : null,
          )}
          {mail.signature ? <ThemedText>{mail.signature}</ThemedText> : null}
          <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.separator }} />
          <ThemedText variant="caption" tone="secondaryLabel">
            {plain ? `mitda · mitda.de · ${CONTACT}` : mail.footer}
          </ThemedText>
        </View>
      </View>
    </View>
  );
}
