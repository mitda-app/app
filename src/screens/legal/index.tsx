import { Link, Stack, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View, type TextStyle } from 'react-native';

import { OPERATOR, type Block } from '@convex/lib/legalTexts';
import { Page, PageTitle } from '@/components/page';
import { titleBreak } from '@/components/screen-title';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, space } from '@/constants/theme';
import { appLang, i18n, t } from '@/i18n';
import { Band, SitePage } from '@/screens/site/shell';


const web = process.env.EXPO_OS === 'web';
const underline = { textDecorationLine: 'underline' } as const;
// These become real links wherever they stand in a text.
const LINKS: Record<string, string> = {
  [OPERATOR.email]: `mailto:${OPERATOR.email}`,
  [OPERATOR.phone]: `tel:${OPERATOR.phone.replace(/\s/g, '')}`,
  'Datenschutzerklärung von mitda': '/legal/privacy',
  'mitda privacy policy': '/legal/privacy',
  'kitbitz.art': 'https://kitbitz.art',
  'OpenStreetMap-Mitwirkende': 'https://www.openstreetmap.org/copyright',
  OpenFreeMap: 'https://openfreemap.org',
  'Google Fonts': 'https://fonts.google.com',
};
const LINKED = new RegExp(`(${Object.keys(LINKS).map((v) => v.replace(/[.+]/g, '\\$&')).join('|')})`);
// A citation never breaks inside: "§" stays with its number, "lit. f" with "DSGVO".
const cite = (s: string) => s.replace(/(§§?|Art\.|Abs\.|Nr\.|lit\.) /g, '$1\u00A0').replace(/ (DSGVO|DSA|DDG|UStG|MStV|JuSchG|TDDDG)\b/g, '\u00A0$1');

// A line that starts with "• " is a list item; what stands before the first one is the list's introduction.
const BULLET = /(?:^|\n)• /;
// Running text, not a title: full lines on the web, where `titleBreak` would balance them into a narrow column.
const wrap = web && ({ textWrap: 'pretty' } as object);

/** Running text with its addresses and names as links (`LINKS`). */
function Paragraph({ text, style }: { text: string; style?: TextStyle }) {
  const { style: hyphens, ...breaks } = titleBreak();
  return (
    <ThemedText selectable {...breaks} style={[hyphens, wrap, style]}>
      {cite(text)
        .split(LINKED)
        .map((part, k) =>
          k % 2 ? (
            <Link key={k} href={LINKS[part] as Href} asChild>
              <ThemedText tone="accent" style={underline}>
                {part}
              </ThemedText>
            </Link>
          ) : (
            part
          ),
        )}
    </ThemedText>
  );
}

/**
 * One legal text: the title as the hero, then headed paragraphs. The texts are German only: the German version is the
 * binding one, and a translation could disagree with it. On the web the page is part of the site (its nav, its footer).
 * `line`: under the title (from when it applies); `before` and `after`: above and under the text (its versions; `LegalDocScreen` in ./doc.tsx).
 */
export function LegalPage({ title, blocks, line, before, after }: { title: string; blocks: Block[]; line?: string; before?: ReactNode; after?: ReactNode }) {
  const content = blocks.map((b, i) => (
    <View key={i} style={{ gap: space.md }}>
      {b.heading ? (
        <ThemedText variant="title" accessibilityRole="header" aria-level={2}>
          {cite(b.heading)}
        </ThemedText>
      ) : null}
      {b.body.map((p, j) => {
        const [intro, ...items] = p.split(BULLET);
        return items.length ? (
          <View key={j} style={{ gap: space.md }}>
            {intro ? <Paragraph text={intro} /> : null}
            <View role="list" style={{ gap: space.sm }}>
              {items.map((item, k) => (
                <View key={k} role="listitem" style={{ flexDirection: 'row', gap: space.sm }}>
                  <ThemedText aria-hidden accessibilityElementsHidden importantForAccessibility="no">
                    •
                  </ThemedText>
                  <Paragraph text={item} style={{ flex: 1 }} />
                </View>
              ))}
            </View>
          </View>
        ) : (
          <Paragraph key={j} text={p} />
        );
      })}
    </View>
  ));
  if (web)
    return (
      <SitePage>
        <Stack.Screen options={{ title, headerShown: false }} />
        <Band nav style={{ paddingTop: space.lg, gap: space.xl }}>
          <View style={{ gap: space.xl, maxWidth: MaxContentWidth }}>
            <PageTitle title={title} subtitle={line || undefined} />
            {before}
            {content}
            {after}
          </View>
        </Band>
      </SitePage>
    );
  return (
    <Page title={title} subtitle={line || undefined}>
      {before}
      {content}
      {after}
    </Page>
  );
}

// Thanks, not a legal text. Never name our stack here (backend, framework, tooling): competitors could copy it.
// Only what is visible anyway (illustrations, fonts, map data) and React. The data sources stay in the Impressum ("Quellen").
const CREDITS: Block[] = [
  { body: ['mitda steht auf der Arbeit vieler anderer. An alle, die ihre Sachen frei teilen: Ohne euch gäbe es das hier nicht.'] },
  {
    heading: 'Illustrationen',
    body: ['Die glänzenden Objekte und die kleinen Büsche stammen von Kitbitz (kitbitz.art), freigegeben unter CC0.'],
  },
  {
    heading: 'Schriften',
    body: ['Unbounded und DM Sans, beide unter der SIL Open Font License 1.1, über Google Fonts. DM Sans nutzen wir auch in einer eigenen, angepassten Version mit gleich breiten Ziffern, unter derselben Lizenz.'],
  },
  {
    heading: 'Karte',
    body: ['Kartendaten © OpenStreetMap-Mitwirkende (ODbL), Kartenkacheln von OpenFreeMap. Alle weiteren Datenquellen stehen im Impressum unter „Quellen“.'],
  },
  { body: ['Und unter allem: React und React Native (MIT).'] },
];

// "KI bei mitda" (/legal/ai): how and why we use AI, in plain words. Not a legal text: what is processed and on which basis
// stands in PRIVACY §§ 7 and 14, and nothing here may promise more than that or than docs/tech/AI.md does.
const AI: Record<'de' | 'en', Block[]> = {
  de: [
    { body: ['In der Stadt ist mehr los, als man mitbekommt. Es steht nur überall verstreut: auf Webseiten, in Kalendern, auf Instagram. Wir nutzen KI, um das an einem Ort zusammenzubringen. Hier steht, was sie bei uns macht, warum wir sie brauchen und was sie nicht darf.'] },
    {
      heading: 'Warum wir KI nutzen',
      body: [
        'mitda ist ein kleines Team. Alle diese Seiten jeden Tag von Hand zu lesen, schaffen wir nicht. Ohne KI gäbe es zwei Auswege: weniger zeigen oder nur die zeigen, die sich selbst eintragen. Dann fehlt das Konzert im Hinterhof, weil niemand Zeit hatte, es irgendwo einzutippen.',
        'Mit KI kann auch ein kleiner Place dabei sein, der niemanden fürs Marketing hat. Und wir haben mehr Zeit für das, was nur Menschen können: hingehen, mit den Leuten reden und auswählen, was wir empfehlen.',
      ],
    },
    {
      heading: 'Was sie macht',
      body: [
        '• Sie liest öffentliche Seiten von Places und Veranstaltern und findet dort Events, mit Zeit, Preis und Altersgrenze.\n• Sie ergänzt, was bei einem Place noch fehlt, von seiner Website, und sucht aus öffentlichen Fotos ein passendes aus.\n• Sie fasst zusammen, worum es bei einem Event geht.\n• Sie übersetzt Beschreibungen, damit auch Leute ohne Deutsch mitkommen.\n• Sie sagt uns, wenn etwas doppelt oder unstimmig aussieht.\n• Sie erkennt, welche Places sich ähneln, damit du neue findest, die zu dir passen.\n• Sie hilft Places beim Schreiben, zum Beispiel mit einem Entwurf für die Beschreibung.\n• Sie weist uns auf öffentliche Texte und Bilder hin, die wir prüfen sollten.',
      ],
    },
    {
      heading: 'Was du davon hast',
      body: ['Mehr Auswahl für heute Abend, auch abseits der großen Häuser. Angaben, die wir öfter prüfen können. Beschreibungen, die schnell sagen, worum es geht, auf Deutsch und Englisch. So hast du mehr Abend und weniger Suche.'],
    },
    {
      heading: 'Was Menschen entscheiden',
      body: [
        'Ob eine Einladung in Entdecken erscheint, ob ein Inhalt verschwindet oder ein Konto gesperrt wird, entscheidet nie eine KI. Auch die Zusammenfassung eines gefundenen Events zeigen wir erst, wenn jemand von uns sie angesehen hat.',
        'Anderes geht live, ohne dass jemand von uns vorher draufschaut:',
        '• Übersetzungen.\n• Vollständige Events aus Quellen, die sich bewährt haben, und kleine Änderungen daran. Neue Events prüft die KI vorher. Hat sie Zweifel, wartet das Event auf uns. Fällt diese Prüfung aus, geht es auch ohne sie live. Absagen und deutlich verschobene Anfangszeiten sehen wir uns immer erst an.\n• Weitere Termine eines Events, das schon live ist, und Angaben, die bei einem Event noch fehlen, zum Beispiel Preis, Altersgrenze, Ticketlink oder Bild.\n• Angaben von der Website eines Place, zum Beispiel Öffnungszeiten, Preisniveau, Altersgrenze, Telefonnummer, Adresse oder Link zum Reservieren. Sie füllen nur Lücken. Was der Place oder wir eingetragen haben, bleibt.\n• Eine Beschreibung und ein Foto für Places, die noch keine haben. Die Beschreibung schreibt die KI nur, wenn der Place seine Seite bei mitda nicht selbst betreut.\n• Was wir der KI für einen neuen Place auftragen, zum Beispiel andere Kategorien oder eine Beschreibung.',
      ],
    },
    {
      heading: 'Was sie nicht macht',
      body: [
        '• Sie liest nicht mit. Deine Nachrichten, Abstimmungen, deine Crew und Einladungen, die du nur per Link teilst, gehen an keine KI.\n• Sie erfindet nichts dazu. Wir lassen keine Fotos von Events oder Places erzeugen und keine Bewertungen schreiben.\n• Sie bewertet dich nicht. „Für dich“ rechnet mitda selbst aus, ohne dass deine Daten an eine KI gehen.',
      ],
    },
    {
      heading: 'Wenn sie sich irrt',
      body: [
        'Das kommt vor. Dann stimmt vielleicht eine Uhrzeit nicht oder eine Übersetzung klingt schief. Tipp auf der Seite auf „Stimmt was nicht?“, und wir sehen es uns an. Was wir korrigieren, bekommt die KI als Beispiel mit, damit derselbe Fehler seltener wird.',
        'Wir nutzen KI da, wo sie mitda besser macht, und lassen sie weg, wo sie nur im Weg wäre.',
      ],
    },
    { heading: 'Und deine Daten?', body: ['Welche Daten dabei verarbeitet werden, von wem und wie lange, steht in der Datenschutzerklärung von mitda. Fragen dazu? Schreib uns: hallo@mitda.de'] },
  ],
  en: [
    { body: ['There’s more going on in this city than you hear about. It’s just scattered: on websites, in calendars, on Instagram. We use AI to bring it together in one place. This page says what it does for us, why we need it and what it isn’t allowed to do.'] },
    {
      heading: 'Why we use AI',
      body: [
        'mitda is a small team. We can’t read all those pages by hand every day. Without AI we would have two ways out: show less, or show only those who enter their events themselves. Then you’d miss the concert in the back yard, because nobody had time to type it in somewhere.',
        'With AI, a small place with nobody to do its marketing can be part of it too. And we have more time for what only people can do: go there, talk to people and choose what we recommend.',
      ],
    },
    {
      heading: 'What it does',
      body: [
        '• It reads public pages of places and organizers and finds events there, with time, price and age limit.\n• It fills in what a place’s page still lacks from the place’s website, and picks a fitting photo from public ones.\n• It sums up what an event is about.\n• It translates descriptions, so people without German can join in.\n• It tells us when something looks like a duplicate or doesn’t add up.\n• It sees which places are alike, so you find new ones that suit you.\n• It helps places with writing, for example with a draft for their description.\n• It points us to public texts and pictures we should check.',
      ],
    },
    {
      heading: 'What you get out of it',
      body: ['More to choose from tonight, beyond the big venues too. Details we can check more often. Descriptions that quickly say what it’s about, in German and English. That means more evening and less searching.'],
    },
    {
      heading: 'What people decide',
      body: [
        'Whether an invitation shows in Discover, whether something is taken down or an account is blocked is never up to an AI. We also show the summary of an event we found only after one of us has looked at it.',
        'Other things go live without one of us looking first:',
        '• Translations.\n• Complete events from sources that have proven reliable, and small changes to them. The AI checks new events first. If it has doubts, the event waits for us. If that check is down, the event goes live without it. We always look at cancellations and clearly moved start times first.\n• Further dates of an event that is already live, and details an event still lacks, such as price, age limit, ticket link or picture.\n• Details from a place’s website, such as opening hours, price level, age limit, phone number, address or booking link. They only fill gaps. What the place or we entered stays.\n• A description and a photo for places that have none yet. The AI only writes the description if the place doesn’t run its own page on mitda.\n• What we tell the AI to do for a new place, for example other categories or a description.',
      ],
    },
    {
      heading: 'What it doesn’t do',
      body: [
        '• It doesn’t read along. Your messages, votes, your crew and invitations you share only by link go to no AI.\n• It doesn’t make things up for us. We don’t have photos of events or places generated, or reviews written.\n• It doesn’t rate you. mitda works out “For you” by itself, without sending your data to an AI.',
      ],
    },
    {
      heading: 'When it gets things wrong',
      body: [
        'It happens. A time may be off, or a translation may sound odd. Tap “Something wrong?” on the page and we’ll look into it. What we correct goes back to the AI as an example, so the same mistake gets rarer.',
        'We use AI where it makes mitda better, and leave it out where it would only get in the way.',
      ],
    },
    { heading: 'And your data?', body: ['Which data is processed, by whom and for how long is in the mitda privacy policy (in German). Questions? Write to us: hallo@mitda.de'] },
  ],
};

export const CreditsScreen = () => <LegalPage title={t('settings.credits')} blocks={CREDITS} line={i18n.locale === 'en' ? t('legal.germanOnly') : undefined} />;
export const AiScreen = () => <LegalPage title={t('settings.ai')} blocks={AI[appLang()]} />;
