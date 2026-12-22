import { Link, Stack, type Href } from 'expo-router';
import { View, type TextStyle } from 'react-native';

import { Page, PageTitle } from '@/components/page';
import { titleBreak } from '@/components/screen-title';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, space } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { Band, SiteNav, SitePage } from '@/screens/site/shell';

// shortcut: the texts must be checked by a lawyer before launch (docs/tech/LEGAL.md).
// One place, so the four pages can't disagree.
const OPERATOR = {
  name: 'Felix Kinze & Leon Trepesch GbR',
  partners: 'Felix Kinze und Leon Trepesch',
  editor: 'Felix Kinze',
  street: 'Eulitzstr. 1',
  city: '09112 Chemnitz',
  email: 'hallo@mitda.de',
  phone: '+49 1567 8692146',
  vatId: 'DE463435130',
  webHost: 'Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen', // website, error log
  dataHost: 'dashserv (Felix Gassan, Realtox Media, Talweg 4s, 21149 Hamburg)', // the live backend, serve.mitda.de
};
const UPDATED = 'Dezember 2026';

type Block = { heading?: string; body: string[] };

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
 * `dated: false` leaves out the "Stand:" line (the credits are thanks, not a legal text). `translated`: the blocks are in the app's language.
 */
function LegalPage({ title, blocks, dated = true, translated = false }: { title: string; blocks: Block[]; dated?: boolean; translated?: boolean }) {
  const subtitle = [dated && t('legal.updated', { date: UPDATED }), !translated && i18n.locale === 'en' && t('legal.germanOnly')].filter(Boolean).join('\n');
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
        <Band style={{ paddingTop: space.lg, gap: space.xl }}>
          <SiteNav />
          <View style={{ gap: space.xl, maxWidth: MaxContentWidth }}>
            <PageTitle title={title} subtitle={subtitle || undefined} />
            {content}
          </View>
        </Band>
      </SitePage>
    );
  return (
    <Page title={title} subtitle={subtitle || undefined}>
      {content}
    </Page>
  );
}

const address = `${OPERATOR.name}\n${OPERATOR.street}\n${OPERATOR.city}\nDeutschland`;
const editorAddress = `${OPERATOR.editor}\n${OPERATOR.street}\n${OPERATOR.city}`;

const IMPRINT: Block[] = [
  { heading: 'Angaben gemäß § 5 DDG', body: [address, `Vertreten durch die Gesellschafter ${OPERATOR.partners}.`] },
  { heading: 'Kontakt', body: [`E-Mail: ${OPERATOR.email}\nTelefon: ${OPERATOR.phone}`] },
  { heading: 'Umsatzsteuer-Identifikationsnummer', body: [`Gemäß § 27a UStG: ${OPERATOR.vatId}`] },
  { heading: 'Verantwortlich für redaktionelle Inhalte nach § 18 Abs. 2 MStV', body: [editorAddress] },
  {
    heading: 'Kontaktstelle nach dem Digital Services Act',
    body: [
      `Für Behörden, die EU-Kommission und das Gremium für digitale Dienste (Art. 11 DSA) sowie für Nutzerinnen und Nutzer (Art. 12 DSA) sind wir unter ${OPERATOR.email} erreichbar. Du kannst uns auf Deutsch oder Englisch schreiben.`,
    ],
  },
  {
    heading: 'Inhalte von Places und Veranstaltern',
    body: [
      'Events, Deals und Angaben zu Places stammen zum Teil von den Places und Veranstaltern selbst. Für diese Inhalte sind sie verantwortlich; wir machen sie uns nicht zu eigen. Neue Einträge sehen wir meist vor der Veröffentlichung durch, bewährte Partner veröffentlichen direkt. Für jede einzelne Angabe einstehen können wir deshalb nicht. Wenn dir ein falscher oder rechtswidriger Inhalt auffällt, nutze bitte „Stimmt was nicht?“ auf der jeweiligen Seite oder schreib uns. Wir kümmern uns zeitnah darum.',
    ],
  },
  {
    heading: 'Quellen',
    body: [
      'Kartendaten © OpenStreetMap-Mitwirkende (ODbL), Kartenkacheln von OpenFreeMap.',
      'Öffnungszeiten zum Teil aus OpenStreetMap, © OpenStreetMap-Mitwirkende (ODbL). Wo das so ist, steht es beim Place.',
      'Wetterdaten: Deutscher Wetterdienst, abgerufen über Bright Sky.',
      'Fahrplandaten: DELFI e.V., bereitgestellt von GTFS.DE (CC BY 4.0); Echtzeitdaten: GTFS.DE (CC BY-SA 4.0). Für die Antworten bei „Wie komm ich heim?“ angepasst.',
      'Fotos ohne eigenes Bild des Places: Wikimedia Commons. Urheber und Lizenz stehen jeweils am Bild.',
    ],
  },
  {
    heading: 'Verbraucherstreitbeilegung',
    body: ['Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.'],
  },
];

const PRIVACY: Block[] = [
  {
    body: [
      'mitda zeigt dir, was in Chemnitz los ist, und hilft dir, mit anderen etwas zu planen. Dafür brauchen wir so wenige Daten wie möglich. Hier erfährst du, welche das sind, wofür wir sie nutzen, wer sie sieht und wann wir sie löschen.',
      'Kurz gesagt: Du kannst mitda ohne Konto nutzen. Wir haben keine Werbung, keine Tracker und keine Analyse-Tools, und wir verkaufen keine Daten. Was in der App genutzt wird, zählen wir nur als Zahl ohne Bezug zu dir; wie viele Geräte mitda nutzen, zählen wir mit einem Prüfwert pro Gerät, ohne Konto und ohne IP-Adresse (Abschnitt 2). Unsere Server stehen in Deutschland. Einige Dienstleister verarbeiten Daten auch in den USA: für Mitteilungen (Abschnitt 10), für E-Mails (Abschnitt 11) und für die KI, die uns bei öffentlichen Texten und Bildern hilft (Abschnitte 7 und 14).',
    ],
  },
  {
    heading: '1. Wer verantwortlich ist',
    body: [
      `${address}\nE-Mail: ${OPERATOR.email}`,
      `Vertreten durch die Gesellschafter ${OPERATOR.partners}. Einen Datenschutzbeauftragten müssen wir nicht benennen. Bei Fragen erreichst du uns direkt unter der E-Mail-Adresse oben.`,
    ],
  },
  {
    heading: '2. Wenn du mitda öffnest',
    body: [
      `mitda läuft auf Servern in Deutschland, die wir bei zwei Anbietern mieten. Die Daten der App, also Konten, Pläne, Bilder und alles andere, was wir laut dieser Erklärung speichern, liegen bei ${OPERATOR.dataHost}. Die Website und unser Fehlerprotokoll laufen bei der ${OPERATOR.webHost}. Beide sind für uns als Auftragsverarbeiter tätig. Wenn wir hier von unserem Server sprechen, meinen wir diese Server. Bei jedem Aufruf verarbeiten sie technisch nötige Daten: deine IP-Adresse, Zeitpunkt, aufgerufene Adresse und Gerätetyp. Das brauchen wir, um die App auszuliefern, sicher zu betreiben und Missbrauch abzuwehren (Art. 6 Abs. 1 lit. f DSGVO). Server-Protokolle löschen wir nach spätestens 7 Tagen.`,
      'Um Abstimmungen, Pläne, Einladungen, Formulare und Heimweg-Abfragen vor Spam zu schützen, speichern wir außerdem Zähler. Die enthalten nicht deine IP-Adresse und nicht die zufällige Kennung, die mitda auf deinem Gerät ablegt, sondern Prüfwerte, die wir daraus zusammen mit einem geheimen Schlüssel berechnen (ein sogenannter Hash). Aus einem Prüfwert lässt sich weder die IP-Adresse noch die Kennung zurückrechnen, und ohne den geheimen Schlüssel kann auch niemand ausprobieren, wozu er gehört. Wir erkennen damit nur, dass dieselbe Adresse oder dasselbe Gerät noch einmal kommt. Die Zähler werden nach einem Tag gelöscht.',
      'Stürzt mitda ab oder geht etwas schief, schickt die App oder Website einen Fehlerbericht an unser eigenes Fehlerprotokoll auf unserem Server bei Hetzner: was schiefging und an welcher Stelle im Programm, Gerätetyp, Betriebssystem, App-Version und die letzten Schritte in der App davor (zum Beispiel welche Taste du gedrückt hast). Er enthält weder deine IP-Adresse noch dein Konto, und Links mit Abstimmungs- oder Einladungscodes nur ohne den Code. Das brauchen wir, um Fehler zu finden und zu beheben (Art. 6 Abs. 1 lit. f DSGVO). Fehlerberichte löschen wir nach 90 Tagen.',
      'Schutz vor Missbrauch: Bist du angemeldet, speichern wir zu deinem Konto einen Geräte-Prüfwert (berechnet wie oben aus einer Kennung deines Geräts, nie die Kennung selbst: auf Android die Android-ID, die mitda von deinem Handy bekommt, auf dem iPhone eine zufällige Kennung, die wir im Schlüsselbund ablegen und die auch nach dem Löschen der App bleibt, im Browser eine zufällige Kennung im Website-Speicher), die Plattform und wann das Gerät zuletzt genutzt wurde. In der App lassen wir außerdem von Apple (App Attest) bzw. Google (Play Integrity) bestätigen, dass die echte mitda-App auf einem echten Gerät läuft; dafür verarbeiten Apple bzw. Google Angaben zu deinem Gerät. So erkennen wir Mehrfachkonten, gefälschte Standorte und umgangene Sperren und halten Deals und Abstimmungen fair (Art. 6 Abs. 1 lit. f DSGVO). Auffällige Vorgänge, etwa ein gefälschter Standort beim Aktivieren eines Deals, protokollieren wir mit Konto und Geräte-Prüfwert und löschen sie nach 90 Tagen. Sperren wir ein Konto wegen eines Verstoßes, speichern wir die Sperre mit dem Geräte-Prüfwert und einem Prüfwert der E-Mail-Adresse bzw. des Apple- oder Google-Kontos, beide berechnet wie oben, auch über die Löschung des Kontos hinaus, damit sie nicht mit einem neuen Konto umgangen wird.',
      'Wie viele mitda nutzen: Damit wir wissen, wie viele Geräte mitda nutzen, wie viele gerade aktiv sind und wie viele wiederkommen, meldet sich die App oder Website bei unserem Server: beim Öffnen, wenn du dich an- oder abmeldest und sonst höchstens alle zehn Minuten, solange sie offen ist. Wir speichern dazu pro Gerät einen eigenen Prüfwert (berechnet wie oben aus der Geräte-Kennung, aber anders als der Prüfwert gegen Missbrauch), die Plattform, die App-Version, die gewählte Region, wann das Gerät zum ersten und zuletzt aktiv war und ob gerade jemand angemeldet ist. Bist du angemeldet, schickt die App dafür deine Anmeldung mit; wir speichern daraus nur Ja oder Nein, nicht, wer du bist. Dein Konto, deine IP-Adresse und was du in der App tust, stehen nicht in dem Eintrag. Daraus bilden wir Zahlen pro Tag, Woche und Monat. Das brauchen wir, um zu sehen, ob mitda genutzt wird, und um Places zeigen zu können, wie viele Menschen mitda erreicht (Art. 6 Abs. 1 lit. f DSGVO). Den Eintrag löschen wir, wenn das Gerät 90 Tage nicht aktiv war; die Zahlen bleiben. Du kannst das Zählen in den Einstellungen ausschalten („Nutzung mitzählen“), auch ohne Konto: Dann meldet sich dein Gerät nicht mehr, wir zählen auch nicht mehr mit, was du in der App öffnest oder nutzt (Abschnitt 6), und wir löschen den Eintrag deines Geräts. Installierst du die App neu oder löschst die Website-Daten, ist das Zählen wieder an.',
      'Neue Funktionen und Varianten: Neue Funktionen schalten wir manchmal erst für einen Teil der Nutzer frei, und manchmal testen wir zwei Varianten einer Sache, um zu sehen, welche besser funktioniert. Dazu fragt die App beim Start unseren Server, was für dein Gerät gilt, und schickt dabei die Geräte-Kennung (bist du angemeldet, zählt stattdessen dein Konto), die Plattform, die App-Version und die gewählte Region mit. Daraus wird nur berechnet, was für dich gilt; gespeichert wird davon auf unserem Server nichts. Bei einem Test zählen wir pro Tag nur, wie oft jede Variante gezeigt wurde und wie oft danach etwas genutzt wurde, ohne festzuhalten, wer was gesehen oder getan hat (Art. 6 Abs. 1 lit. f DSGVO: mitda verbessern und Neues sicher einführen).',
      'Meldest du uns über „Stimmt was nicht?“ eine falsche Angabe oder einen problematischen Inhalt, speichern wir den Grund, deine Notiz und, wenn du angemeldet bist, den Bezug zu deinem Konto. Deinen Namen und deine E-Mail-Adresse speichern wir nur, wenn du sie bei der Meldung eines unangemessenen oder rechtswidrigen Inhalts angibst, dazu deine Erklärung, dass die Angaben nach bestem Wissen stimmen: um die Meldung einordnen zu können, dir den Eingang zu bestätigen und dir per E-Mail zu sagen, was wir entschieden haben (Art. 16 DSA, Art. 6 Abs. 1 lit. c DSGVO; im Übrigen Art. 6 Abs. 1 lit. f DSGVO: richtige Angaben in mitda). Der betroffene Place sieht Meldungen zu falschen Angaben, aber nie, von wem sie stammen. Namen und E-Mail-Adresse löschen wir, sobald die Meldung erledigt ist, die Meldung selbst sechs Monate danach. Löschst du dein Konto, bleibt die Meldung ohne Bezug zu dir. Meldest du eine offene Runde oder eine Einladung, speichern wir dazu, um wen es geht und was dort in dem Moment stand (bei einer Runde Event, Tag und Vorname, bei einer Einladung Titel, Tag, Name des Gastgebers und Text, nie die Adresse einer privaten Wohnung). So können wir die Meldung auch prüfen, wenn der Inhalt inzwischen geändert oder gelöscht ist. Diese Angaben löschen wir mit der Meldung. Gegen Missbrauch zählen wir Meldungen pro Konto oder, ohne Konto, pro IP-Adresse, die wir dafür nur als Prüfwert wie oben speichern; den Zähler löschen wir nach einem Tag.',
      'Ist deine Version von mitda zu alt, zeigt die App einen Hinweis mit dem Weg zum Update. Auf dem iPhone fragt sie dafür bei Bedarf einmal bei Apple nach der Seite von mitda im App Store. Apple erfährt dabei deine IP-Adresse und dass es um mitda geht, sonst nichts (Art. 6 Abs. 1 lit. f DSGVO).',
      'Wetterdaten, Fotos und Vorschauen verlinkter Artikel und Posts holt unser Server selbst ab. Dabei gibt er keine Daten von dir weiter. Alle Bilder in mitda kommen von unserem eigenen Server.',
    ],
  },
  {
    heading: '3. Was auf deinem Gerät gespeichert wird',
    body: [
      'Damit mitda funktioniert, speichern wir einige Angaben auf deinem Gerät (im App-Speicher oder im Browser): eine zufällige Gast-Kennung (damit deine Stimme dir zugeordnet bleibt), den Namen, den du beim Abstimmen oder Zusagen angibst, auf Wunsch Geburtsmonat und -jahr und dein Zuhause für den Heimweg, deine Interessen, die Pläne, Abende und Einladungen, die du auf diesem Gerät gemacht oder geöffnet hast, deine letzten Suchen, welche Einträge du geöffnet hast und welche dir gezeigt wurden (für „Für dich“, Abschnitt 6), deine Anmeldung und deine Einstellungen (zum Beispiel Darstellung, Sprache, Region, Haptik), dazu welche Funktionen und Varianten für dein Gerät gelten (damit mitda beim nächsten Start gleich richtig aussieht). Im Browser merken wir uns außerdem in einem Cookie ohne Kennung, dass du schon einmal im Feed warst, damit mitda.de dir beim nächsten Mal gleich den Feed zeigt statt der Startseite.',
      'Diese Speicherung ist unbedingt erforderlich, um dir die Funktionen bereitzustellen, die du nutzt (§ 25 Abs. 2 Nr. 2 TDDDG). Cookies für Werbung oder Statistik setzen wir nicht. Du kannst die Daten jederzeit löschen, indem du die App löschst oder die Website-Daten im Browser entfernst. Nur die Geräte-Kennung gegen Missbrauch (Abschnitt 2) bleibt auf dem iPhone im Schlüsselbund und ist auf Android fest; das ist nötig, damit Deal-Grenzen nicht durch Neuinstallieren umgangen werden. Dieselbe Kennung nutzen wir, um Geräte zu zählen (Abschnitt 2).',
    ],
  },
  {
    heading: '4. Abstimmen über einen Link',
    body: [
      'Teilt jemand einen Abstimmungslink mit dir, kannst du ohne Konto abstimmen. Wir speichern dann den Namen, den du angibst, deine Stimmen und deine Gast-Kennung. Alle, die den Link haben, sehen deinen Namen und wofür du gestimmt hast. Gib deshalb gern nur deinen Vornamen oder einen Spitznamen an.',
      'Rechtsgrundlage ist die Teilnahme an der Abstimmung, die du nutzt (Art. 6 Abs. 1 lit. b DSGVO). Pläne und alle Stimmen dazu löschen wir automatisch 90 Tage nach dem Abend, um den es geht.',
    ],
  },
  {
    heading: '5. Mit Konto',
    body: [
      'Du meldest dich mit einem Login-Link oder Code per E-Mail, mit Apple oder mit Google an. Login-Codes löschen wir nach der Anmeldung, spätestens nach 10 Minuten. Wir speichern deine E-Mail-Adresse, deinen Namen und die Kennung des Anmeldedienstes. Meldest du dich mit Apple oder Google an, speichern wir zu dieser Anmeldung die E-Mail-Adresse, die der Anbieter uns als bestätigt mitteilt (bei Apple kann das eine verborgene Weiterleitungsadresse sein). Wir nutzen sie, um zu erkennen, dass eine weitere Anmeldung zu deinem bestehenden Konto gehört, damit du nicht versehentlich zwei Konten hast, und um dir E-Mails zu deinem Konto zu schicken, etwa das Ergebnis eines Plans. Meldest du dich mit Apple oder Google an, erfährt der jeweilige Anbieter, dass du dich bei mitda anmeldest. Dafür gelten zusätzlich die Datenschutzbestimmungen von Apple bzw. Google.',
      'In deinem Konto speichern wir: Name, Interessen, auf Wunsch Geburtsmonat und -jahr (nie den Tag), ob du den Wochenend-Drop willst, welche Mitteilungen du ausgeschaltet hast, Sprache und Region, ob deine Crew sieht, was du dir merkst, was du mit „Weniger davon“ seltener sehen willst und welcher Fassung der Nutzungsbedingungen du wann zugestimmt hast.',
      'Was du in der App tust, speichern wir, damit es funktioniert: deine Listen, Pläne und Stimmen, gespeicherte Abende, Einladungen und Zusagen, Places und Veranstalter, denen du folgst, offene Runden, eingelöste Deals und deine Mitteilungen in der App.',
      'Rechtsgrundlage ist der Nutzungsvertrag mit dir (Art. 6 Abs. 1 lit. b DSGVO). Die Daten bleiben gespeichert, bis du dein Konto löschst, soweit unten keine kürzere Frist steht.',
    ],
  },
  {
    heading: '6. „Für dich“: wie wir sortieren',
    body: [
      'Für das Highlight oben und die Reihe „Für dich“ wählen wir Events und Places danach aus, was zu dir passt. Dafür zählen deine Interessen, dein Alter, wem du folgst und was du mit „Weniger davon“ abgewählt hast. Bist du angemeldet, leiten wir außerdem aus dem, was du dir merkst, planst, wofür du stimmst, welche Deals du einlöst und was du bei „Wie war’s?“ antwortest, ab, welche Arten von Events und Places du magst (zum Beispiel günstig oder draußen). Wir zeigen dir auch Places, die deinen ähneln oder die Leute mit ähnlichem Geschmack mögen. Dafür vergleichen wir, welche Places dieselben Leute mögen, aber erst ab fünf Personen; wer das ist, erfährt niemand. Auf deinem Gerät zählt mit, was du schon geöffnet hast, was dir gezeigt wurde und, wenn du „In der Nähe“ nutzt, wie weit es ist. Das ist eine Form von Profiling. Es geschieht nur in mitda, es hat keine rechtlichen oder ähnlich erheblichen Folgen für dich, und es entscheidet nicht automatisch über dich im Sinne von Art. 22 DSGVO. Darunter zeigt mitda immer alles nach Zeit sortiert, ohne Auswahl. Deine Interessen änderst oder löschst du unter Konto. Was wir über deinen Geschmack ableiten, steht in deiner Datei unter „Meine Daten“ (Abschnitt 17). Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.',
      '„Beliebt“ und „Gerade angesagt“ berechnen wir aus Zahlen: wie oft Einträge gemerkt, geplant, eingelöst und geöffnet wurden. Aufrufe zählen wir nur pro Eintrag und Tag, ohne Bezug zu dir, und löschen die Zahlen nach fünf Wochen (Art. 6 Abs. 1 lit. f DSGVO).',
      'Um mitda zu verbessern, zählen wir außerdem, wie oft „Für dich“ gezeigt und geöffnet wird, wie oft die Schritte auf Abstimmungsseiten genutzt werden und wie oft Bereiche und Funktionen der App geöffnet werden (zum Beispiel die Karte, die Suche oder das Teilen): nur als Zahl pro Tag, ohne Kennung, ohne IP-Adresse und ohne Bezug zu dir. Schaltest du „Nutzung mitzählen“ in den Einstellungen aus, zählt dein Gerät hier und bei den Aufrufen nicht mehr mit.',
      'Damit die Auswahl besser wird, merken wir uns außerdem zu einzelnen gezeigten Karten, ob sie geöffnet wurden, an welcher Stelle sie standen, zu welcher Tageszeit und was für die Auswahl gezählt hat (zum Beispiel „passt zu den Interessen“). Diese Einträge tragen weder dein Konto noch eine Kennung deines Geräts, und wir können sie dir nicht zuordnen. Wir löschen sie nach 90 Tagen (Art. 6 Abs. 1 lit. f DSGVO). Auch sie entstehen nicht, wenn „Nutzung mitzählen“ aus ist.',
      'Für Places zählen wir pro Tag, wie oft ihre Link-Seite (mitda.de/@…) geöffnet, dort etwas angetippt oder der QR-Code auf ihrem Schild gescannt wurde: nur als Zahl, ohne Uhrzeit, ohne Kennung und ohne IP-Adresse.',
    ],
  },
  {
    heading: '7. Crew, offene Runden, Listen und Einladungen',
    body: [
      'Crew: Deine Crew sind die Leute mit Konto, mit denen du über Abstimmungslinks geplant hast, die über deinen Crew-Link dazugekommen sind oder mit denen du nach einer offenen Runde „Gerne wieder“ gesagt hast. Wer durch gemeinsames Planen dazugehört, berechnen wir jedes Mal neu. Gespeichert wird, wen du aus deiner Crew entfernt hast und wer dir schon als neu angezeigt wurde.',
      'Crew-Link: Du kannst Leute auch mit deinem Crew-Link oder dem QR-Code dazu in deine Crew holen. Wer ihn öffnet, sieht deinen Vornamen. Nimmt jemand an, speichern wir die Verbindung zwischen euch beiden, bis einer den anderen entfernt oder sein Konto löscht.',
      'Merken in der Crew: Deine Crew sieht deinen Vornamen bei Events und Places, die du dir gemerkt oder für die du gestimmt hast („hat’s auf dem Schirm“), bei Places und Veranstaltern, denen du folgst („Maya folgt“), und bei Events der nächsten Tage, zu denen du nach einem festgelegten Plan oder mit einer offenen Runde gehst. Das machen wir, weil gemeinsames Planen der Kern von mitda ist und deine Crew damit rechnet (berechtigtes Interesse, Art. 6 Abs. 1 lit. f DSGVO). Du kannst das unter Konto jederzeit ausschalten.',
      '„Ich bin heute unterwegs“ und „Bin daheim“: Sagst du deiner Crew, dass du heute unterwegs bist, speichern wir den Abend, auf Wunsch das Event und wer dabei ist. Deine Crew sieht es und bekommt eine Mitteilung. Tippst du „Bin daheim“, erfahren das die Leute, mit denen du an dem Abend unterwegs warst: nur dass und wann, nie wo. Beides löschen wir nach etwa zwei Tagen (Art. 6 Abs. 1 lit. b DSGVO).',
      'Offene Runden: Wer eine Runde aufmacht, sieht die Vornamen der Leute, die mitwollen. Wer dabei ist, sieht die Vornamen der anderen in der Runde. Runden sehen nur Leute aus derselben Altersgruppe (unter 18 oder ab 18). Wir speichern dazu, was ihr angebt: Größe der Gruppe, freie Plätze, Stichworte, Treffpunkt, Erkennungszeichen und die kurzen fertigen Nachrichten am Abend („Bin da“). Treffpunkt, Erkennungszeichen und Nachrichten sieht nur, wer dabei ist. Runden löschen wir einen Tag nach dem Event (Art. 6 Abs. 1 lit. b DSGVO).',
      '„Gerne wieder?“: Am Morgen nach einer Runde fragen wir, mit wem du gern wieder losziehst. Sagen beide Ja, gehört ihr zur Crew des anderen. Sonst erfährt niemand deine Antwort. Ein Nein und offene Fragen löschen wir nach 14 Tagen, ein Ja bleibt, bis einer von euch sein Konto löscht.',
      'Listen: Eine Liste sieht nur, wer den Link dazu hat. Den Link teilst nur du. Dasselbe gilt für Abende aus „Überrasch mich“, die du speicherst: Wer den Link hat, sieht die Stationen und deinen Vornamen. Wir löschen sie einen Tag nach der letzten Station.',
      'Einladungen: Lädst du selbst zu etwas ein, speichern wir Titel, Art, Beginn und auf Wunsch Ende und Text, den Ort (ein Place, ein Treffpunkt draußen oder eine private Adresse), deinen Namen als Gastgeber, dein Konto und deine Gast-Kennung. Wer den Link hat, sieht die Einladung mit deinem Namen. Eine private Adresse sehen nur du und Gäste, die zugesagt haben. Allen anderen zeigen wir nur, dass es bei dir ist. Weil jeder mit dem Link zusagen kann, teile ihn nur mit Leuten, die die Adresse kennen dürfen.',
      'Antwortest du auf eine Einladung, speichern wir deinen Namen, deine Antwort (ja, vielleicht oder nein), deine Gast-Kennung und, wenn du angemeldet bist, dein Konto. Deinen Namen und deine Antwort sehen der Gastgeber und die Gäste, die zugesagt haben. Der Gastgeber kann Gäste herausnehmen; damit sie danach keine Adresse und keine Namen mehr sehen, merken wir uns ihre Gast-Kennung und ihr Konto bei der Einladung.',
      'Eine private Adresse löschen wir zwei Tage nach dem Beginn, spätestens beim täglichen Aufräumen danach, und sofort, wenn du die Einladung absagst. Die Einladung selbst löschen wir mit allen Antworten 90 Tage nach dem Beginn. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.',
      'Einladungen in Entdecken: Fragst du an, dass deine Einladung in Entdecken für alle zu sehen ist, speichern wir zusätzlich, was du dafür angibst: wie viele kommen können, ob sie nur ab 18 ist, bei einer Einladung nach Hause den Stadtteil und deine Zustimmung, dass Fremde nach einer Zusage deine Adresse lesen, und wie wir dich erreichen, also Vor- und Nachname, E-Mail-Adresse und auf Wunsch Telefonnummer. Diese Kontaktdaten sehen nur du und wir. Wir brauchen sie, um bei Fragen zur Anfrage mit dir zu sprechen (Art. 6 Abs. 1 lit. b DSGVO). Wir löschen sie zwei Tage nach dem Beginn, spätestens beim täglichen Aufräumen danach, und sofort, wenn du die Anfrage zurücknimmst oder dein Konto löschst. Sagen wir Ja, sehen alle in mitda Titel, Text, Beginn, deinen Namen als Gastgeber und den Ort, bei einer privaten Wohnung nur den Stadtteil. Sagen wir Nein, speichern wir den Grund und zeigen ihn dir.',
      'Bevor wir entscheiden, schauen wir uns die Einladung an. Dabei hilft uns eine KI von Anthropic (mehr dazu in Abschnitt 14). Sie bekommt nur, was dort alle lesen würden: den Titel, den Text, den Treffpunkt draußen und den Stadtteil. Sie zeigt uns Stellen, die nicht hineingehören, zum Beispiel Beleidigungen, Werbung oder Privates über andere. Ob deine Einladung erscheint, entscheidet immer ein Mensch. Nicht an die KI gehen dein Konto, dein Name als Gastgeber, deine Kontaktdaten, die Adresse einer privaten Wohnung und deine Gäste. Telefonnummern, E-Mail-Adressen und Links in deinem Text ersetzen wir vorher, bei einer Einladung nach Hause auch Straßen mit Hausnummer. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (in Entdecken soll nichts Verletzendes oder Verbotenes stehen). Den Hinweis der KI löschen wir, sobald wir entschieden haben, du die Anfrage zurücknimmst oder die Einladung beginnt. Wir merken uns nur, um welche Art von Problem es ging, ohne deinen Text und ohne Bezug zu dir.',
      'Einladungen, die du nur per Link teilst, Nachrichten, Abstimmungen, Meldungen und alles aus deiner Crew gehen an keine KI.',
    ],
  },
  {
    heading: '8. Alter',
    body: [
      'Bei Deals mit Alkohol und Events mit Altersgrenze fragen wir einmal nach Geburtsmonat und -jahr. Damit zeigen wir dir nur Angebote, die für dich erlaubt sind, und trennen offene Runden nach Altersgruppen. Rechtsgrundlagen: Art. 6 Abs. 1 lit. b DSGVO und unser berechtigtes Interesse am Jugendschutz (Art. 6 Abs. 1 lit. f DSGVO).',
      'Die Angabe bleibt auf deinem Gerät oder, wenn du angemeldet bist, in deinem Konto. Du kannst sie jederzeit entfernen und innerhalb deiner Altersgruppe ändern. Damit niemand über eine neue Angabe in die Runden der anderen Altersgruppe kommt, behalten wir in deinem Konto den zuerst angegebenen Monat, auch wenn du die Angabe entfernst, bis du dein Konto löschst (Jugendschutz, Art. 6 Abs. 1 lit. f DSGVO). Hast du dich vertippt, schreib uns. Places prüfen das Alter vor Ort selbst. Sie erfahren dein Geburtsdatum über mitda nicht.',
    ],
  },
  {
    heading: '9. Deals einlösen',
    body: [
      'Sicherst du einen Deal, speichern wir, welcher Deal es war, wann und für wie viele Personen. So halten wir die Grenzen ein: einmal pro Nacht oder seltener, wenn der Place das so eingestellt hat. Damit das auch mit einem zweiten Konto gilt, speichern wir dazu den Geräte-Prüfwert (Abschnitt 2) (Art. 6 Abs. 1 lit. b und f DSGVO). Der Place sieht Zahlen, also wie viele Gruppen wie groß waren. Nur in den 10 Minuten, in denen du den Deal vorzeigst, sieht das Team die ersten zwei Buchstaben deines Vornamens, damit es Gruppen auseinanderhalten kann. Bezahlt eine Marke einen Deal, sieht auch sie nur Zahlen: wie viele Runden und Personen es waren, an welchen Wochentagen und bei welchen Places.',
      'Aktivierst du einen Deal im Place, schickt die App deinen Standort einmal an uns. Wir prüfen damit nur, ob du wirklich vor Ort bist (höchstens 150 m entfernt) und ob die Angabe echt wirkt. Den Standort speichern wir nicht, nur das Ergebnis: Wirkt er auffällig, sieht das Team das beim Vorzeigen, und wir protokollieren es (Abschnitt 2) (Art. 6 Abs. 1 lit. b und f DSGVO). Ohne Standortfreigabe kannst du Deals ansehen und sichern, aber nicht aktivieren.',
      'Nach 90 Tagen entfernen wir von eingelösten Deals den Bezug zu deinem Konto und den Geräte-Prüfwert. Übrig bleibt nur, wann welcher Deal für wie viele Personen eingelöst wurde. Das bewahren wir drei Jahre auf, um den Places zeigen zu können, was mitda bringt (Art. 6 Abs. 1 lit. f DSGVO). Nur wenn ein Place einen Deal pro Person auf Dauer begrenzt (etwa „einmal pro Person“), bleibt der Bezug, solange es den Deal gibt; sonst ließe sich die Grenze umgehen. Löschst du dein Konto früher, bleibt bis dahin nur der Geräte-Prüfwert daran, damit Grenzen nicht mit einem neuen Konto umgangen werden.',
    ],
  },
  {
    heading: '10. Mitteilungen',
    body: [
      'Push-Mitteilungen bekommst du nur, wenn du sie in deinem Handy erlaubst. Dann speichern wir eine Gerätekennung (Push-Token). Mitteilungen gibt es zum Beispiel, wenn jemand in deine Runde will, ein Place, dem du folgst, etwas Neues hat oder der Wochenend-Drop da ist. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, für den Zugriff auf das Gerät § 25 Abs. 2 Nr. 2 TDDDG.',
      'Zugestellt werden Mitteilungen auf dem iPhone von Apple (Apple Push Notification Service) und auf Android von Google (Firebase Cloud Messaging). Unser Server schickt ihnen dafür die Gerätekennung und den Inhalt der Mitteilung, in dem auch Vornamen stehen können (etwa „Lena will mit“). Apple und Google verarbeiten diese Daten auch in den USA. Für Google gelten die Standardvertragsklauseln der EU-Kommission (Art. 46 Abs. 2 lit. c DSGVO), für Apple zusätzlich die Datenschutzbestimmungen von Apple. Dasselbe gilt für Anzeigen auf dem Sperrbildschirm, etwa zu einer Runde oder deinem Heimweg.',
      'Einzelne Arten von Mitteilungen, auch den Wochenend-Drop, schaltest du unter Konto → Mitteilungen aus, alle zusammen in den Einstellungen deines Handys. Beim Abmelden und beim Löschen deines Kontos löschen wir die Gerätekennung.',
    ],
  },
  {
    heading: '11. E-Mails',
    body: [
      'Login-Links, Hinweise für Places, Eingangsbestätigungen, unsere Antworten und Entscheidungen zu Meldungen versenden wir über Resend (Resend, Inc., USA). Resend verarbeitet dafür deine E-Mail-Adresse und den Inhalt der E-Mail. Mit Resend haben wir einen Vertrag zur Auftragsverarbeitung und die Standardvertragsklauseln der EU-Kommission geschlossen (Art. 28 und Art. 46 Abs. 2 lit. c DSGVO). Hast du ein Konto, aber kein Gerät für Mitteilungen, schicken wir dir das Wichtigste per E-Mail: wenn sich an einem Event in deinen Plänen etwas ändert, wenn dein Plan die erste Stimme bekommt oder feststeht und wenn es um deine offene Runde geht. Newsletter verschicken wir nicht.',
      'Schreibst du uns eine E-Mail oder in der App eine Nachricht, speichern wir sie mit deiner Adresse, dem Betreff und den Anhängen, damit wir antworten und eine Unterhaltung nachvollziehen können. Auch E-Mails an uns kommen über Resend an. Schickst du uns unter Konto „Feedback an uns“, bekommen wir deinen Text als E-Mail, dazu App-Version, Plattform und, wenn du angemeldet bist, die Kennung deines Kontos und deine E-Mail-Adresse für die Antwort. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, wenn es um deine Nutzung oder einen Place geht, sonst Art. 6 Abs. 1 lit. f DSGVO (Anfragen beantworten). Wir bewahren Unterhaltungen auf, solange wir sie für dein Anliegen und Rückfragen dazu brauchen. Du kannst uns jederzeit bitten, sie früher zu löschen.',
      'Warteliste: Solange mitda noch nicht im App Store und bei Google Play ist, kannst du auf der Startseite deine E-Mail-Adresse eintragen. Wir schicken dir dann einen Bestätigungslink; erst wenn du ihn öffnest, stehst du auf der Liste (Einwilligung, Art. 6 Abs. 1 lit. a DSGVO). Die Warteliste ist für Menschen ab 16 Jahren. Ohne Bestätigung löschen wir die Adresse nach 48 Stunden. Wir schreiben dir genau eine E-Mail, wenn die App da ist, und löschen die Adresse danach. Über den Link in der Bestätigungsmail oder per Nachricht an uns kannst du deine Einwilligung jederzeit widerrufen.',
    ],
  },
  {
    heading: '12. Karten',
    body: [
      'Auf dem iPhone zeigt Apple Karten die Karte. Auf Android und im Browser laden wir Kartenkacheln von OpenFreeMap. Dabei erfährt der jeweilige Kartendienst (Apple bzw. OpenFreeMap) deine IP-Adresse und welchen Kartenausschnitt du ansiehst, sonst nichts. Das ist nötig, um dir die Karte zu zeigen, die du öffnest (Art. 6 Abs. 1 lit. f DSGVO).',
      'Deinen Standort fragen wir nur ab, wenn du „In der Nähe“ oder den Standort-Knopf auf der Karte antippst und es deinem Gerät erlaubst. Die App rechnet damit auf deinem Gerät aus, wie weit es bis zu einem Event oder Place ist, und zeigt dir auf der Karte, wo du bist. Dein Standort bleibt dabei auf deinem Gerät: Wir senden ihn nicht an unsere Server und speichern ihn nicht. Das Auslesen ist nötig für die Funktion, die du damit aufrufst (§ 25 Abs. 2 Nr. 2 TDDDG). Die Freigabe kannst du jederzeit in den Einstellungen deines Geräts zurücknehmen.',
      '„Wie komm ich heim?“: Dein Zuhause (Adresse, Haltestelle oder Ort) speichern wir nur auf deinem Gerät. Für eine Antwort schickt die App die Koordinaten des Places und deines Zuhauses an unseren eigenen Fahrplan-Server; wir speichern sie dabei nicht. Tippst du „Meinen Standort verwenden“, senden wir deinen Standort einmal an diesen Server, um die nächste Adresse zu finden, und speichern ihn nicht. Auch wenn du eine Adresse suchst, für dein Zuhause oder für eine Einladung, geht das Getippte nur an diesen Server und wird dort nicht gespeichert. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.',
      'Schaltest du „Heimweg begleiten“ ein, speichern wir bis wenige Stunden nach dem Abend: die Koordinaten deines Zuhauses auf etwa 100 m gerundet (ohne Adresse), den Ort und die Zeit, die gefundene Verbindung, die Gerätekennung für Mitteilungen und, wenn du angemeldet bist, dein Konto. Damit prüfen wir am Abend die Verbindung und schicken dir die Erinnerung (Abschnitt 10). Auf dem iPhone geht die Anzeige auf dem Sperrbildschirm über Apple (Apple Push Notification Service). Schaltest du es aus, löschen wir die Daten sofort. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.',
    ],
  },
  {
    heading: '13. „Wie war’s?“',
    body: [
      'Am Morgen nach einem Abend fragen wir dich in der App, wie ein Event oder Place war, bei dem du wahrscheinlich warst. Dafür speichern wir zu deinem Konto, an welchem Abend du wohl wo warst, woran wir das erkennen (ein eingelöster Deal, ein festgelegter Plan, eine offene Runde, eine Heimweg-Erinnerung, „In den Kalender“ oder eine Liste) und deine Antwort. Zwei Hinweise berechnet nur dein Gerät, und nur wenn du „In der Nähe“ eingeschaltet hast: ob es während des Events in der Nähe war oder deutlich weit weg. Das prüft es, solange die Event-Seite offen ist, und für Events, die du gespeichert, geplant oder mit einer offenen Runde vorhast, jedes Mal, wenn du die App öffnest. Dein Standort verlässt dabei nie dein Gerät; an uns geht nur „war in der Nähe“ oder „war nicht dort“. Ist es nicht sicher, dass du dort warst, fragen wir zuerst, ob du dabei warst.',
      'Deine Antwort nutzen wir für „Für dich“ (Abschnitt 6) und für den Hinweis bei deiner Crew, etwa „Lena fand’s super“ (Abschnitt 7; ausschaltbar unter Konto). Öffentlich ist sie nie, es gibt keine Bewertungen oder Zahlen. „Fand nicht statt“ geht als Meldung an uns (Abschnitt 2). Morgens bekommst du dazu höchstens eine Mitteilung, ab 16 Jahren. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, für den Crew-Hinweis Art. 6 Abs. 1 lit. f DSGVO. Wir löschen die Einträge nach drei Jahren oder mit deinem Konto.',
    ],
  },
  {
    heading: '14. Für Places und Veranstalter',
    body: [
      'Fragst du an, einem Place beizutreten oder einen Eintrag zu übernehmen, speichern wir die Angaben aus dem Formular: Name des Places, Adresse, Ansprechperson, Telefon oder E-Mail und deine Nachricht. Gehörst du zum Team eines Places, speichern wir deine Rolle und protokollieren, wer was geändert hat. Das brauchen wir, um Anfragen zu prüfen und den Place zu verwalten (Art. 6 Abs. 1 lit. b DSGVO) und um bei Problemen nachvollziehen zu können, wer was getan hat (Art. 6 Abs. 1 lit. f DSGVO). Das Protokoll löschen wir nach drei Jahren.',
      'Places und Veranstalter können sich auch ohne Konto über die Formulare auf mitda.de/for-places und mitda.de/for-organizers melden. Dann speichern wir den Namen des Places, Veranstalters oder Events, Adresse, Ansprechperson, E-Mail-Adresse, auf Wunsch Telefonnummer und Nachricht, schicken eine Eingangsbestätigung und nach unserer Prüfung entweder einen Einladungslink für das Konto oder eine Absage (Art. 6 Abs. 1 lit. b DSGVO, Anbahnung eines Vertrags). Nehmen wir den Place auf, bleiben die Kontaktangaben beim Place, solange er bei mitda ist. Eine abgelehnte Anfrage löschen wir nach sechs Monaten.',
      'Fragt eine Marke über mitda.de/for-brands an, speichern wir die E-Mail-Adresse, den Namen der Marke, was sie ausgeben möchte und auf Wunsch Name, Telefonnummer und Nachricht. Wir behandeln die Anfrage wie eine E-Mail an uns (Abschnitt 11; Art. 6 Abs. 1 lit. b und f DSGVO).',
      'Schreibt jemand Listen für mitda, zeigen wir mit seinem Einverständnis öffentlich Name, Rolle, einen kurzen Text, ein Bild und einen Link, solange die Listen in mitda stehen (Art. 6 Abs. 1 lit. b DSGVO).',
      'Events und Angaben zu Places übernehmen wir auch aus öffentlichen Quellen: von Webseiten und Social-Media-Profilen der Places und Veranstalter, aus OpenStreetMap, von Google Maps und aus Kinoprogrammen. Darin können Namen stehen, zum Beispiel von Künstlerinnen, Künstlern oder Fotografen eines Bildes. Wir zeigen sie, um über das Event zu informieren und Bilder richtig zu kennzeichnen (Art. 6 Abs. 1 lit. f DSGVO), solange der Eintrag in mitda steht. Möchtest du deinen Namen oder ein Bild von dir nicht in mitda sehen, schreib uns.',
      'Places, die schon in mitda stehen, sprechen wir persönlich, per Post oder per E-Mail an und nennen ihnen eine eigene Seite (mitda.de/claim/…). Dafür notieren wir zum Place, wann und auf welchem Weg wir ihn angesprochen haben, eine Ansprechperson und eine E-Mail-Adresse, wenn wir sie kennen (vom Place selbst oder von seiner öffentlichen Seite), unsere Notizen dazu und wann die Seite zum ersten Mal geöffnet wurde (ohne Angaben dazu, wer sie geöffnet hat). Antwortet jemand dort auf die Frage nach der Bildfreigabe, speichern wir die Antwort, den angegebenen Namen, auf Wunsch den Namen eines Fotografen, den Zeitpunkt und die Fassung des Textes. Das brauchen wir, um die Freigabe nachweisen und eine Ablehnung einhalten zu können (Art. 6 Abs. 1 lit. b und lit. f DSGVO). Wir löschen diese Angaben drei Jahre nach dem Ende der Freigabe; eine Ablehnung merken wir uns, solange der Place in mitda steht, damit seine Bilder draußen bleiben.',
      'Einige Texte bearbeitet für uns eine KI von Anthropic (Anthropic Ireland, Limited, Irland): Sie übersetzt Beschreibungen, schreibt auf Wunsch einen Entwurf oder einen Text zum Posten und liest Öffnungszeiten aus einem Text, den du einfügst. Dafür schicken wir ihr diesen Text, deine Notizen für den Entwurf und Angaben zum Place oder Event, aber nicht deinen Namen, deine E-Mail-Adresse oder andere Daten aus deinem Konto. Schreib deshalb nichts Persönliches über andere hinein. Außerdem liest die KI öffentliche Webseiten und Beiträge von Places und Veranstaltern und sieht öffentliche Fotos der Places an, damit wir ihre Events zeigen können. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, für die öffentlichen Seiten und die Übersetzungen Art. 6 Abs. 1 lit. f DSGVO (vollständige und verständliche Einträge).',
      'Dieselbe KI sieht sich an, was Places und Veranstalter bei uns veröffentlichen: die Texte zu Place, Events, Serien und Deals und die eigenen Bilder zu Place und Events. Sie zeigt uns, was wir prüfen sollten, zum Beispiel Beleidigungen, verbotene Angebote oder Kinder, die auf einem Bild gut zu erkennen sind. Wer auf einem Bild zu sehen ist, soll sie nicht herausfinden. Die KI löscht, sperrt und veröffentlicht dabei nichts, das entscheidet immer ein Mensch. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (sichere Inhalte für alle, die mitda nutzen, und Schutz der Abgebildeten). Den Hinweis der KI löschen wir, sobald wir entschieden haben.',
      'Anthropic verarbeitet die Texte und Bilder auch in den USA. Es gelten ein Vertrag zur Auftragsverarbeitung und die Standardvertragsklauseln der EU-Kommission (Art. 28 und Art. 46 Abs. 2 lit. c DSGVO). Anthropic trainiert damit keine KI-Modelle und löscht sie in der Regel nach 30 Tagen, länger bleiben sie nur bei Verdacht auf Missbrauch oder wenn ein Gesetz es verlangt.',
      'Um ähnliche Places zu finden, schicken wir außerdem Name, Art, Stichworte und Beschreibung der Places an einen KI-Dienst von Google, also nur, was ohnehin auf ihrer Seite in mitda steht. Daten von Gästen sind nicht dabei (Art. 6 Abs. 1 lit. f DSGVO: passende Tipps).',
    ],
  },
  {
    heading: '15. Wer deine Daten bekommt',
    body: [
      'Nur die oben genannten Dienstleister (dashserv, Hetzner, Resend, Anthropic), Apple und Google für Anmeldung, Geräteprüfung (Abschnitt 2) und Mitteilungen, und die Kartendienste. dashserv, Hetzner, Resend und Anthropic arbeiten nach unserer Weisung. Andere Nutzer sehen nur das, was in den Abschnitten 4 und 7 steht, Places und Marken nur das, was in Abschnitt 9 steht. Behörden erhalten Daten nur, wenn wir gesetzlich dazu verpflichtet sind.',
    ],
  },
  {
    heading: '16. Löschen',
    body: [
      'Unter Konto → Konto löschen löschst du dein Konto sofort, mit Anmeldedaten, Profil, Stimmen, Listen, Runden, Folgen, Anfragen, „Wie war’s?“-Einträgen, Geräten und Gerätekennungen. Ausnahmen: Eingelöste Deals bleiben ohne Bezug zu deinem Konto (Abschnitt 9). Protokolle auffälliger Vorgänge laufen nach 90 Tagen aus, Sperren bleiben bestehen (Abschnitt 2). Pläne, Abende und Einladungen, die du erstellt hast, bleiben für die anderen bis zur automatischen Löschung sichtbar (Abschnitte 4 und 7), ebenfalls ohne dein Konto und deinen Namen. Bei einer Einladung zu dir nach Hause sehen Gäste, die zugesagt haben, auch die Adresse bis dahin weiter: Sag sie vorher ab, wenn du das nicht willst, dann löschen wir die Adresse sofort. Was du für einen Place an uns geschrieben hast, bleibt in dessen Unterhaltung, ohne deinen Namen und deine Adresse. Hast du uns unabhängig davon per E-Mail geschrieben, sag uns Bescheid, dann löschen wir auch das. Bist du der letzte Inhaber eines Places, übergib den Place bitte vorher an jemand anderen aus dem Team.',
      'Daten auf deinem Gerät verschwinden, wenn du die App löschst oder die Website-Daten im Browser entfernst.',
    ],
  },
  {
    heading: '17. Deine Rechte',
    body: [
      'Du hast das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18) und Datenübertragbarkeit (Art. 20). Eine Einwilligung kannst du jederzeit für die Zukunft widerrufen (Art. 7 Abs. 3). Schreib uns dafür einfach eine E-Mail.',
      'Die Daten zu deinem Konto bekommst du auch direkt in der App: Unter Konto → Meine Daten erstellt mitda eine Datei mit allem, was wir zu deinem Konto gespeichert haben, in einem gängigen, maschinenlesbaren Format (JSON). Von Nachrichten an uns enthält sie deine eigenen; unsere Antworten liest du in der Unterhaltung in der App. Nicht in der Datei sind die Kennung deiner Anmeldung mit Apple oder Google, Einträge im Sicherheitsprotokoll und Sperren (Abschnitt 2) und das Änderungsprotokoll eines Places (Abschnitt 14); die bekommst du auf Anfrage per E-Mail.',
      'Du kannst dich außerdem bei einer Datenschutz-Aufsichtsbehörde beschweren. Für uns zuständig ist die Sächsische Datenschutz- und Transparenzbeauftragte, Devrientstraße 5, 01067 Dresden.',
    ],
  },
  {
    heading: '18. Dein Widerspruchsrecht',
    body: [
      'Verarbeiten wir Daten auf Grundlage unseres berechtigten Interesses (Art. 6 Abs. 1 lit. f DSGVO), kannst du dem jederzeit widersprechen, wenn sich das aus deiner besonderen Situation ergibt (Art. 21 DSGVO). Wir verarbeiten die Daten dann nicht mehr, außer wir haben zwingende schutzwürdige Gründe, die deine Interessen überwiegen, oder wir brauchen sie, um Rechtsansprüche durchzusetzen oder abzuwehren. Eine E-Mail an uns genügt.',
      'Dem Zählen von Geräten und Nutzung (Abschnitte 2 und 6) widersprichst du ohne Begründung direkt in der App: Einstellungen → Nutzung mitzählen.',
    ],
  },
  {
    heading: '19. Musst du Daten angeben?',
    body: [
      'Nein. Du kannst mitda ohne Konto und ohne Angaben nutzen. Manche Funktionen gehen aber nur mit bestimmten Angaben: Zum Abstimmen und zum Antworten auf eine Einladung brauchst du einen Namen, für eigene Einladungen ein Konto, für offene Runden ein Konto mit Vornamen und Alter, für Deals mit Alkohol dein Alter.',
    ],
  },
  {
    heading: '20. Änderungen',
    body: [
      'Ändert sich mitda, passen wir diese Erklärung an. Das Datum oben zeigt den aktuellen Stand. Über wichtige Änderungen informieren wir dich in der App.',
    ],
  },
];

const TERMS: Block[] = [
  {
    heading: '1. Wer wir sind und worum es geht',
    body: [
      `mitda ist eine kostenlose App und Website für Events, Places und Gruppen-Deals in Chemnitz. Anbieter ist die ${OPERATOR.name} („wir“, Kontakt im Impressum). Diese Bedingungen regeln, wie du mitda nutzen darfst. Sie gelten, sobald du mitda nutzt, mit oder ohne Konto.`,
      'Für Places und Veranstalter, die eigene Inhalte einstellen, gelten zusätzlich die Partnerbedingungen.',
    ],
  },
  {
    heading: '2. Wer mitda nutzen darf',
    body: [
      'Du musst mindestens 14 Jahre alt sein. Bist du unter 18, brauchst du für die Nutzung die Zustimmung deiner Eltern oder Erziehungsberechtigten.',
    ],
  },
  {
    heading: '3. Dein Konto',
    body: [
      'Ein Konto ist freiwillig. Deine Angaben müssen stimmen, vor allem dein Alter: Danach richtet sich, welche Deals und offenen Runden du siehst. Halte deinen Zugang geheim und sag uns Bescheid, wenn jemand anderes ihn nutzt. Pro Person ist ein Konto erlaubt. Du kannst dein Konto jederzeit in der App löschen.',
    ],
  },
  {
    heading: '4. Was mitda ist und was nicht',
    body: [
      'mitda zeigt Angebote von Places und Veranstaltern. Verträge über Events, Tickets, Speisen, Getränke oder Deals schließt du nur mit dem jeweiligen Place oder Veranstalter, nicht mit uns. Für deren Leistung ist allein der Place bzw. Veranstalter verantwortlich.',
      'Einträge von Places und Veranstaltern sind deren Angaben. Wir sehen viele davon vor der Veröffentlichung durch, machen sie uns aber nicht zu eigen. Zeiten, Preise und Angebote können sich kurzfristig ändern. Verbindlich ist, was der Place oder Veranstalter vor Ort bzw. auf seiner Seite angibt. Links führen zu fremden Seiten, für deren Inhalt wir nicht verantwortlich sind.',
      'Awareness-Angaben (etwa „Awareness-Team vor Ort“) machen die Places selbst. Wir sehen sie durch, bevor sie erscheinen, können aber nicht dafür einstehen, dass sie an jedem Abend zutreffen. Wetterangaben sind Vorhersagen des Deutschen Wetterdienstes.',
      '„Wie komm ich heim?“ und „Heimweg begleiten“ beruhen auf Fahrplan- und Echtzeitdaten der Verkehrsunternehmen. Fahrten können ausfallen, sich verspäten oder anders fahren, und Mitteilungen können spät oder gar nicht ankommen, etwa wenn dein Handy aus oder offline ist. Verlass dich nachts deshalb nicht allein auf mitda und prüf im Zweifel die Auskunft des Verkehrsunternehmens.',
    ],
  },
  {
    heading: '5. Wie wir sortieren',
    body: [
      'Die Liste des Abends zeigt alles nach Beginn sortiert. Für das Highlight oben und die Reihe „Für dich“ zählt vor allem, ob ein Eintrag von unserer Redaktion hervorgehoben ist, ob er zu deinen Interessen und deinem Alter passt und ob du dem Place folgst. Außerdem fließen ein: ob es einen Gruppen-Deal gibt, ob deine Crew ihn sich gemerkt hat, ob er gerade beliebt ist (siehe Datenschutzerklärung Abschnitt 6) und das Wetter. Für Platzierungen bezahlt niemand. Sollte sich das ändern, kennzeichnen wir bezahlte Platzierungen deutlich als „Anzeige“.',
    ],
  },
  {
    heading: '6. Deals',
    body: [
      'Für jeden Deal gelten die Bedingungen, die in der App stehen, etwa Wochentage, Uhrzeiten, Gruppengröße und eine Höchstzahl pro Tag. Zeig den Code erst, wenn das Personal vor dir steht: Er gilt danach nur kurz und kann einmal genutzt werden. Pro Person kannst du einen Deal einmal pro Nacht einlösen (eine Nacht endet um 6 Uhr morgens), seltener, wenn der Place das so eingestellt hat. Deals sind nicht übertragbar und lassen sich nicht in Geld tauschen.',
      'Alkohol gibt es nur im Rahmen des Jugendschutzgesetzes: Bier, Wein und Sekt ab 16, andere alkoholische Getränke ab 18. Der Place darf und muss das Alter vor Ort prüfen, zum Beispiel per Ausweis, und darf den Deal ablehnen, wenn die Bedingungen nicht erfüllt sind. Deine Altersangabe in mitda ersetzt diese Prüfung nicht.',
      'Hält sich ein Place nicht an seinen Deal, sag uns bitte Bescheid. Einen Anspruch gegen uns auf die Leistung des Places hast du nicht, auch nicht, wenn mitda gerade nicht erreichbar ist und du den Code deshalb nicht zeigen kannst.',
    ],
  },
  {
    heading: '7. Abstimmungen, Listen und offene Runden',
    body: [
      'Abstimmungen und Listen sieht jeder, der den Link hat. Teile Links nur mit Leuten, die sie sehen sollen.',
      'Offene Runden bringen dich mit Leuten zusammen, die du vielleicht nicht kennst. Wir prüfen nicht, wer sie sind, und auch die Altersgruppen beruhen auf eigenen Angaben. Triff dich deshalb an öffentlichen Orten, sag jemandem, wo du bist, und geh, wenn sich etwas nicht gut anfühlt. Melde uns jedes Verhalten, das dir komisch vorkommt. Verabredungen mit anderen triffst du selbst; wir sind daran nicht beteiligt.',
    ],
  },
  {
    heading: '8. Regeln fürs Miteinander',
    body: [
      'In mitda ist nicht erlaubt:\n• falsche Angaben, vor allem zum Alter, und Konten für andere Personen\n• beleidigende, bedrohende, diskriminierende, sexuelle oder sonst rechtswidrige Namen, Listentitel oder Inhalte\n• Spam, Werbung ohne unsere Zustimmung und das Manipulieren von Abstimmungen\n• Codes zu teilen, zu kopieren oder Deals auf andere Weise zu missbrauchen\n• andere zu belästigen oder ihnen nachzustellen\n• mitda automatisiert auszulesen, zu überlasten oder Sicherheitsfunktionen zu umgehen',
      'Namen, Listentitel und Antworten, die du eingibst, zeigen wir den Leuten, für die sie gedacht sind (siehe Datenschutzerklärung). Dafür räumst du uns ein kostenloses, einfaches Recht ein, solange sie in mitda stehen.',
    ],
  },
  {
    heading: '9. Melden und Moderation',
    body: [
      'Ist dir ein Inhalt aufgefallen, der rechtswidrig ist oder gegen diese Regeln verstößt, nutze „Stimmt was nicht?“ auf der jeweiligen Seite oder schreib uns eine E-Mail. Erkläre kurz, worum es geht und warum, und sag uns, wo genau der Inhalt zu finden ist. Wir prüfen jede Meldung zeitnah, sorgfältig und unvoreingenommen und sagen dir, was wir entschieden haben, wenn du uns eine Kontaktmöglichkeit gibst.',
      'Neue Inhalte von Places und Veranstaltern sehen wir meist vor der Veröffentlichung von Hand durch; Partner, die sich bewährt haben, veröffentlichen direkt. Über Inhalte und Sperren entscheiden immer Menschen. Automatisch geschieht nur eines: Sperren wir ein Konto, gilt die Sperre auch für das Gerät und das Apple- oder Google-Konto, damit sie nicht mit einem neuen Konto umgangen wird. Verstößt ein Inhalt gegen das Recht oder diese Bedingungen, können wir ihn ablehnen, entfernen oder seine Sichtbarkeit einschränken und bei schweren oder wiederholten Verstößen Konten sperren. Dabei berücksichtigen wir die Interessen aller Beteiligten, auch die Meinungsfreiheit.',
      'Betrifft eine solche Maßnahme dich, erklären wir dir die Gründe, sofern wir dich erreichen können. Bist du nicht einverstanden, schreib uns. Wir sehen uns die Entscheidung dann noch einmal an. Der Weg zu den Gerichten steht dir immer offen.',
    ],
  },
  {
    heading: '10. Kündigen und Sperren',
    body: [
      'Du kannst den Nutzungsvertrag jederzeit beenden, indem du dein Konto löschst oder mitda nicht mehr nutzt. Wir können ihn mit einer Frist von zwei Wochen kündigen. Verstößt du schwer gegen diese Bedingungen oder gegen das Recht, können wir dein Konto auch sofort sperren oder löschen.',
    ],
  },
  {
    heading: '11. Verfügbarkeit',
    body: [
      'mitda ist kostenlos. Wir arbeiten daran, dass alles stimmt und die App gut läuft, können aber nicht garantieren, dass sie immer verfügbar und fehlerfrei ist. Wir dürfen Funktionen ändern, ergänzen oder einstellen, wenn das für dich zumutbar ist.',
    ],
  },
  {
    heading: '12. Haftung',
    body: [
      'Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit, für Schäden an Leben, Körper oder Gesundheit, nach dem Produkthaftungsgesetz und soweit wir eine Garantie übernommen haben.',
      'Bei leichter Fahrlässigkeit haften wir nur, wenn wir eine wesentliche Vertragspflicht verletzen, also eine Pflicht, deren Erfüllung die Nutzung von mitda erst möglich macht und auf die du dich verlassen darfst. Dann ist die Haftung auf den Schaden begrenzt, der bei solchen Verträgen typisch und vorhersehbar ist. Diese Regeln gelten auch für unsere Mitarbeitenden und Beauftragten.',
      'Für die Leistungen der Places und Veranstalter, für das Verhalten anderer Nutzer und für Angaben Dritter (Abschnitt 4) sind wir nicht verantwortlich. Unsere Haftung für eigene Fehler richtet sich auch dort nach den beiden Absätzen oben.',
    ],
  },
  {
    heading: '13. Änderungen dieser Bedingungen',
    body: [
      'Wenn wir diese Bedingungen ändern, informieren wir dich vorher in der App und bitten dich um deine Zustimmung. Stimmst du nicht zu, kannst du mitda bis zur Kündigung weiter nach den bisherigen Bedingungen nutzen. Wir können den Vertrag dann aber mit einer Frist von zwei Wochen kündigen.',
    ],
  },
  {
    heading: '14. Schlussbestimmungen',
    body: [
      'Es gilt deutsches Recht unter Ausschluss des UN-Kaufrechts. Hast du deinen gewöhnlichen Aufenthalt in einem anderen EU-Staat, behältst du den Schutz der zwingenden Verbraucherschutzvorschriften dort. Ist eine Bestimmung unwirksam, bleiben die übrigen wirksam.',
    ],
  },
];

const PARTNERS: Block[] = [
  {
    heading: '1. Für wen diese Bedingungen gelten',
    body: [
      `Diese Bedingungen gelten für Places, Veranstalter, Vereine und Initiativen („Partner“), die bei mitda Places, Events oder Deals einstellen oder verwalten. Vertragspartner ist die ${OPERATOR.name} („wir“). Ergänzend gelten die Nutzungsbedingungen. Wer für einen Partner handelt, versichert, dazu berechtigt zu sein.`,
      'Abweichende Bedingungen des Partners gelten nur, wenn wir ihnen ausdrücklich in Textform zustimmen.',
    ],
  },
  {
    heading: '2. Beitreten und Team',
    body: [
      'Ihr könnt einen neuen Place anlegen lassen oder einen bestehenden Eintrag übernehmen. Wir prüfen jede Anfrage und dürfen sie ohne Begründung ablehnen. Einen Anspruch auf Aufnahme gibt es nicht.',
      'Wer einen Place als Inhaber verwaltet, kann weitere Personen ins Team einladen und ist dafür verantwortlich, dass nur Berechtigte Zugang haben. Was ein Teammitglied in mitda tut, gilt als Handlung des Partners. Ändern sich Ansprechperson oder Kontaktdaten, gebt uns bitte Bescheid oder passt sie in der App an.',
    ],
  },
  {
    heading: '3. Kosten',
    body: [
      'mitda ist für Partner zurzeit kostenlos. Gebühren, etwa pro eingelöstem Gruppen-Deal, führen wir nur mit einer gesonderten Vereinbarung ein, der ihr ausdrücklich zustimmen müsst.',
    ],
  },
  {
    heading: '4. Eure Inhalte',
    body: [
      'Ihr seid für eure Inhalte verantwortlich: Texte, Bilder, Zeiten, Preise, Altersgrenzen und Deals. Sie müssen stimmen, aktuell sein und dürfen nicht gegen Rechte Dritter oder Gesetze verstoßen, etwa das Urheberrecht, das Wettbewerbsrecht (keine irreführenden Angaben), die Preisangabenverordnung, das Gaststättenrecht oder das Jugendschutzgesetz. Preise gebt ihr als Endpreise inklusive Umsatzsteuer an. Fällt ein Event aus oder ändert sich etwas, passt ihr den Eintrag unverzüglich an oder sagt es uns.',
      'Bilder und Texte stellt ihr nur ein, wenn ihr die nötigen Rechte daran habt, auch von abgebildeten Personen. Fügt ihr einen Bildlink ein, speichern wir eine Kopie des Bildes auf unserem Server.',
      'Eure Events veranstaltet ihr selbst: Genehmigungen, Sicherheit, Brandschutz, Musikrechte und alles Weitere liegen bei euch. Awareness-Angaben setzt ihr nur, wenn sie an den angegebenen Abenden stimmen, und nehmt sie sonst sofort heraus.',
    ],
  },
  {
    heading: '5. Nutzungsrechte',
    body: [
      'Dieser Abschnitt gilt für zwei Arten von Inhalten: (a) was ihr selbst in mitda einstellt, und (b) Bilder, Videos und Texte, die ihr oder andere in eurem Auftrag öffentlich zu eurem Place oder euren Events zeigt, etwa auf eurer Website, euren Social-Media-Profilen, Event-Seiten, Ticket-Seiten oder in Pressemappen. Aus (b) dürfen wir selbst auswählen, was zu eurem Place oder Event passt, und eine Kopie davon speichern.',
      'Ihr räumt uns an diesen Inhalten ein einfaches, kostenloses, zeitlich für die Dauer des Vertrags und räumlich unbeschränktes Recht ein, sie zu vervielfältigen, öffentlich zugänglich zu machen und zu verbreiten, und zwar im Zusammenhang mit eurem Place oder euren Events: in App und Website, in Teilen-Bildern, Vorschauen, Widgets und Stories, im Wochenend-Drop, in Mitteilungen, in sozialen Medien, in Pressearbeit und in Werbung für mitda, online wie gedruckt. Wir dürfen sie dafür kürzen, zuschneiden, verkleinern, im Format anpassen, Standbilder aus Videos nehmen, sie mit Text, Logos oder anderen Inhalten kombinieren und automatisch übersetzen, ohne sie zu entstellen oder den Sinn zu verändern. Soweit nötig, dürfen wir das Recht an Dienstleister, die für uns arbeiten, und an Plattformen weitergeben, auf denen wir posten, aber nur für diese Zwecke.',
      'Ihr versichert, dass ihr dieses Recht einräumen dürft, auch für Bilder, die Fotografen oder Agenturen für euch gemacht haben, und dass abgebildete Personen einverstanden sind. Nennt uns, wer als Urheber genannt werden soll; dann nennen wir ihn, wo das Format es zulässt. Ohne Angabe verzichtet ihr, soweit ihr das dürft, auf eine Nennung. Sollen wir einen Inhalt nicht nutzen, schaltet ihn in der App ab oder sagt es uns: Wir nehmen ihn innerhalb von drei Werktagen heraus.',
      'Das Recht endet für einen Inhalt, wenn ihr ihn löscht oder uns sagt, dass wir ihn nicht nutzen sollen, und für alle Inhalte, wenn der Vertrag endet. Bereits geteilte Bilder, Posts und Links müssen wir nicht zurückholen.',
      'Euren Namen und euer Logo dürfen wir nennen, um auf eure Angebote hinzuweisen.',
    ],
  },
  {
    heading: '6. Prüfen, Ablehnen und Entfernen',
    body: [
      'Wir prüfen neue Inhalte vor der Veröffentlichung. Partnern, denen wir vertrauen, können wir erlauben, ohne vorherige Prüfung zu veröffentlichen. Wir dürfen Inhalte ablehnen, entfernen oder ihre Sichtbarkeit einschränken, wenn sie gegen Recht oder diese Bedingungen verstoßen, falsch oder veraltet sind oder wir eine begründete Meldung erhalten. Die Gründe nennen wir euch in der App oder per E-Mail. Ihr könnt dann Stellung nehmen.',
      'Wollen wir euren Zugang ganz sperren, nennen wir euch die Gründe vorher. Bei schweren Verstößen, Gefahr im Verzug oder wenn das Gesetz uns dazu verpflichtet, dürfen wir sofort handeln und begründen es dann unverzüglich.',
    ],
  },
  {
    heading: '7. Deals',
    body: [
      'Ein Deal ist euer Angebot an die Gäste. Wer die angegebenen Bedingungen erfüllt und während der Gültigkeit einen Code zeigt, bekommt den Deal. Euer Personal bestätigt die Gruppengröße mit einem Tippen. Ihr könnt Deals jederzeit selbst pausieren oder ändern. Das gilt ab dann. Codes, die Gäste schon vorher gezeigt haben, löst ihr bitte noch ein.',
      'Bietet nur Deals an, die ihr in den angegebenen Zeiten auch erfüllen könnt. Deals dürfen nicht zu übermäßigem Alkoholkonsum verleiten: keine Flatrates, keine Trinkspiele, keine Mengenrabatte auf Spirituosen. Deals mit Tabak, E-Zigaretten, Shishas, Cannabis oder Glücksspiel sind nicht erlaubt. Für eure Leistung haftet ihr gegenüber euren Gästen selbst. Ist mitda kurz nicht erreichbar, entscheidet ihr vor Ort, ob ihr den Deal gewährt.',
      'Ihr erfahrt, wie viele Gruppen welcher Größe einen Deal eingelöst haben. Beim Vorzeigen sieht euer Team zehn Minuten lang die ersten zwei Buchstaben des Vornamens und, falls der Standort auffällig wirkte, einen Hinweis darauf. Das nutzt ihr nur zum Einlösen und gebt es nicht weiter. Weitere persönliche Daten der Gäste geben wir nicht weiter.',
    ],
  },
  {
    heading: '8. Jugendschutz',
    body: [
      'Für den Jugendschutz in eurem Place und bei euren Events seid allein ihr verantwortlich, besonders für Alterskontrollen beim Ausschank (§ 9 JuSchG) und beim Einlass (§§ 4 und 5 JuSchG). Die Altersangaben in mitda beruhen auf Selbstauskunft der Gäste und ersetzen keine Kontrolle. Stellt die Altersgrenzen von Deals und Events korrekt ein: mindestens 16 für Bier, Wein und Sekt, 18 für alles mit Spirituosen. Richtet Alkohol-Deals nicht gezielt an Jüngere. Bietet ihr Deals mit Alkohol an, könnt ihr eine alkoholfreie Variante hinterlegen, die Jüngere stattdessen sehen.',
    ],
  },
  {
    heading: '9. Ranking und eigene Inhalte',
    body: [
      'Wie wir sortieren, steht in den Nutzungsbedingungen unter „Wie wir sortieren“. Die wichtigsten Kriterien sind: Beginn, redaktionelle Hervorhebung, die Interessen und das Alter der Nutzer, ob sie dem Place folgen, ob es einen Gruppen-Deal gibt, wie beliebt ein Eintrag gerade ist und das Wetter. Partner können eine bessere Platzierung zurzeit nicht kaufen.',
      'Unsere Redaktion („mitda Redaktion“) stellt selbst Places und Events ein und stellt den Wochenend-Drop zusammen. Diese Inhalte behandeln wir beim Sortieren wie eure, außer dass die Redaktion Einträge als Highlight auswählt.',
      'Daten: Ihr seht in der App die Zahlen zu euren eingelösten Deals. Wir nutzen zusammengefasste Nutzungszahlen, um mitda zu verbessern. Personenbezogene Daten von Gästen erhaltet ihr nicht und wir verkaufen keine Daten an Dritte.',
    ],
  },
  {
    heading: '10. Haftung und Freistellung',
    body: [
      'Wir haften nach Abschnitt 12 der Nutzungsbedingungen. Wir garantieren nicht, dass mitda euch eine bestimmte Zahl an Gästen bringt oder jederzeit erreichbar ist.',
      'Macht jemand Ansprüche gegen uns geltend, weil ein Inhalt von euch (auch einer aus euren eigenen Kanälen nach Abschnitt 5) oder ein Deal Rechte Dritter oder Gesetze verletzt oder weil ihr einen Deal nicht erfüllt, stellt ihr uns davon frei, einschließlich angemessener Kosten der Rechtsverteidigung, soweit ihr die Verletzung zu vertreten habt. Wir informieren euch unverzüglich und stimmen das Vorgehen mit euch ab.',
    ],
  },
  {
    heading: '11. Laufzeit und Kündigung',
    body: [
      'Der Vertrag läuft auf unbestimmte Zeit. Ihr könnt ihn jederzeit beenden, indem ihr uns schreibt. Wir können mit einer Frist von 30 Tagen kündigen und nennen euch die Gründe. Das Recht zur fristlosen Kündigung aus wichtigem Grund bleibt unberührt.',
      'Nach dem Ende entfernen wir eure Deals und Events. Den Place selbst können wir weiter als redaktionellen Eintrag mit öffentlichen Angaben zeigen, ohne eure Bilder und Texte.',
    ],
  },
  {
    heading: '12. Änderungen',
    body: [
      'Änderungen dieser Bedingungen teilen wir euch mindestens 30 Tage vorher in der App oder per E-Mail mit. Seid ihr nicht einverstanden, könnt ihr den Vertrag bis dahin fristlos kündigen. Änderungen, zu denen uns ein Gesetz oder eine Behörde verpflichtet, dürfen auch kurzfristiger gelten.',
    ],
  },
  {
    heading: '13. Fragen und Beschwerden',
    body: [`Schreibt uns an ${OPERATOR.email}. Wir antworten in der Regel innerhalb weniger Werktage.`],
  },
  {
    heading: '14. Schlussbestimmungen',
    body: [
      'Es gilt deutsches Recht unter Ausschluss des UN-Kaufrechts. Seid ihr Kaufleute, juristische Personen des öffentlichen Rechts oder öffentlich-rechtliches Sondervermögen, ist Gerichtsstand Chemnitz. Ist eine Bestimmung unwirksam, bleiben die übrigen wirksam.',
    ],
  },
];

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
    body: ['Unbounded und DM Sans, beide unter der SIL Open Font License 1.1, über Google Fonts.'],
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
        '• Sie liest öffentliche Seiten von Places und Veranstaltern und findet dort Events, mit Zeit, Preis und Altersgrenze.\n• Sie fasst zusammen, worum es bei einem Event geht.\n• Sie übersetzt Beschreibungen, damit auch Leute ohne Deutsch mitkommen.\n• Sie sagt uns, wenn etwas doppelt oder unstimmig aussieht.\n• Sie erkennt, welche Places sich ähneln, damit du neue findest, die zu dir passen.\n• Sie hilft Places beim Schreiben, zum Beispiel mit einem Entwurf für die Beschreibung.\n• Sie weist uns auf öffentliche Texte und Bilder hin, die wir prüfen sollten.',
      ],
    },
    {
      heading: 'Was du davon hast',
      body: ['Mehr Auswahl für heute Abend, auch abseits der großen Häuser. Angaben, die wir öfter prüfen können. Beschreibungen, die schnell sagen, worum es geht, auf Deutsch und Englisch. So hast du mehr Abend und weniger Suche.'],
    },
    {
      heading: 'Was Menschen entscheiden',
      body: [
        'KI schlägt vor, wir entscheiden. Ob eine Einladung in Entdecken erscheint, ob ein Inhalt verschwindet oder ein Konto gesperrt wird, entscheidet nie eine KI. Auch die Zusammenfassung eines gefundenen Events zeigen wir erst, wenn jemand von uns sie angesehen hat.',
        'Zwei Dinge gehen ohne diesen Blick live: Übersetzungen und vollständige Events aus Quellen, die sich bewährt haben. Hat die KI bei so einem Event Zweifel, wartet es auf uns.',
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
        '• It reads public pages of places and organizers and finds events there, with time, price and age limit.\n• It sums up what an event is about.\n• It translates descriptions, so people without German can join in.\n• It tells us when something looks like a duplicate or doesn’t add up.\n• It sees which places are alike, so you find new ones that suit you.\n• It helps places with writing, for example with a draft for their description.\n• It points us to public texts and pictures we should check.',
      ],
    },
    {
      heading: 'What you get out of it',
      body: ['More to choose from tonight, beyond the big venues too. Details we can check more often. Descriptions that quickly say what it’s about, in German and English. That means more evening and less searching.'],
    },
    {
      heading: 'What people decide',
      body: [
        'AI suggests, we decide. Whether an invitation shows in Discover, whether something is taken down or an account is blocked is never up to an AI. We also show the summary of an event we found only after one of us has looked at it.',
        'Two things go live without that look: translations, and complete events from sources that have proven reliable. If the AI has doubts about such an event, it waits for us.',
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

export const CreditsScreen = () => <LegalPage title={t('settings.credits')} blocks={CREDITS} dated={false} />;
export const AiScreen = () => <LegalPage title={t('settings.ai')} blocks={AI[i18n.locale === 'en' ? 'en' : 'de']} dated={false} translated />;
export const ImprintScreen = () => <LegalPage title={t('settings.imprint')} blocks={IMPRINT} />;
export const PrivacyScreen = () => <LegalPage title={t('settings.privacy')} blocks={PRIVACY} />;
// A soft hyphen, so the long German title breaks into two full-size lines ("Nutzungs-/bedingungen"), never mid-syllable.
const soft = (s: string) => s.replace('bedingungen', '\u00ADbedingungen');
export const TermsScreen = () => <LegalPage title={soft(t('settings.terms'))} blocks={TERMS} />;
export const PartnersScreen = () => <LegalPage title={soft(t('settings.partners'))} blocks={PARTNERS} />;
