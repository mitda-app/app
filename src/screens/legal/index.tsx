import { Link, Stack, type Href } from 'expo-router';
import { View } from 'react-native';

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
  host: 'Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen',
};
const UPDATED = 'Dezember 2026';

type Block = { heading?: string; body: string[] };

const web = process.env.EXPO_OS === 'web';
const underline = { textDecorationLine: 'underline' } as const;
// These become real links wherever they stand in a text.
const LINKS: Record<string, string> = {
  [OPERATOR.email]: `mailto:${OPERATOR.email}`,
  [OPERATOR.phone]: `tel:${OPERATOR.phone.replace(/\s/g, '')}`,
  'kitbitz.art': 'https://kitbitz.art',
  'OpenStreetMap-Mitwirkende': 'https://www.openstreetmap.org/copyright',
  OpenFreeMap: 'https://openfreemap.org',
  'Google Fonts': 'https://fonts.google.com',
};
const LINKED = new RegExp(`(${Object.keys(LINKS).map((v) => v.replace(/[.+]/g, '\\$&')).join('|')})`);
// A citation never breaks inside: "§" stays with its number, "lit. f" with "DSGVO".
const cite = (s: string) => s.replace(/(§§?|Art\.|Abs\.|Nr\.|lit\.) /g, '$1\u00A0').replace(/ (DSGVO|DSA|DDG|UStG|MStV|JuSchG|TDDDG)\b/g, '\u00A0$1');

/**
 * One legal text: the title as the hero, then headed paragraphs. The texts are German only: the German version is the
 * binding one, and a translation could disagree with it. On the web the page is part of the site (its nav, its footer).
 * `dated: false` leaves out the "Stand:" line (the credits are thanks, not a legal text).
 */
function LegalPage({ title, blocks, dated = true }: { title: string; blocks: Block[]; dated?: boolean }) {
  const subtitle = [dated && t('legal.updated', { date: UPDATED }), i18n.locale === 'en' && t('legal.germanOnly')].filter(Boolean).join('\n');
  const content = blocks.map((b, i) => (
    <View key={i} style={{ gap: space.md }}>
      {b.heading ? (
        <ThemedText variant="title" accessibilityRole="header" aria-level={2}>
          {cite(b.heading)}
        </ThemedText>
      ) : null}
      {b.body.map((p, j) => (
        <ThemedText key={j} selectable {...titleBreak()}>
          {cite(p)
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
      ))}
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
      'Kurz gesagt: Du kannst mitda ohne Konto nutzen. Wir haben keine Werbung, keine Tracker und keine Analyse-Tools, und wir verkaufen keine Daten. Was in der App genutzt wird, zählen wir nur als Zahl ohne Bezug zu dir; wie viele Geräte mitda nutzen, zählen wir mit einem Prüfwert pro Gerät, ohne Konto und ohne IP-Adresse (Abschnitt 2). Unser Server steht in Deutschland. Nur für Mitteilungen und E-Mails nutzen wir Dienstleister in den USA (Abschnitte 10 und 11).',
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
      `App und Website laufen auf unserem Server bei ${OPERATOR.host}, der für uns als Auftragsverarbeiter tätig ist. Bei jedem Aufruf verarbeitet der Server technisch nötige Daten: deine IP-Adresse, Zeitpunkt, aufgerufene Adresse und Gerätetyp. Das brauchen wir, um die App auszuliefern, sicher zu betreiben und Missbrauch abzuwehren (Art. 6 Abs. 1 lit. f DSGVO). Server-Protokolle löschen wir nach spätestens 7 Tagen.`,
      'Um Abstimmungen, Pläne und Heimweg-Abfragen vor Spam zu schützen, speichern wir außerdem Zähler. Die enthalten nicht deine IP-Adresse und nicht die zufällige Kennung, die mitda auf deinem Gerät ablegt, sondern Prüfwerte, die wir daraus zusammen mit einem geheimen Schlüssel berechnen (ein sogenannter Hash). Aus einem Prüfwert lässt sich weder die IP-Adresse noch die Kennung zurückrechnen, und ohne den geheimen Schlüssel kann auch niemand ausprobieren, wozu er gehört. Wir erkennen damit nur, dass dieselbe Adresse oder dasselbe Gerät noch einmal kommt. Die Zähler werden nach einem Tag gelöscht.',
      'Stürzt mitda ab oder geht etwas schief, schickt die App oder Website einen Fehlerbericht an unser eigenes Fehlerprotokoll auf demselben Server: was schiefging und an welcher Stelle im Programm, Gerätetyp, Betriebssystem, App-Version und die letzten Schritte in der App davor (zum Beispiel welche Taste du gedrückt hast). Er enthält weder deine IP-Adresse noch dein Konto, und Links mit Abstimmungs- oder Einladungscodes nur ohne den Code. Das brauchen wir, um Fehler zu finden und zu beheben (Art. 6 Abs. 1 lit. f DSGVO). Fehlerberichte löschen wir nach 90 Tagen.',
      'Schutz vor Missbrauch: Bist du angemeldet, speichern wir zu deinem Konto einen Geräte-Prüfwert (berechnet wie oben aus einer Kennung deines Geräts, nie die Kennung selbst: auf Android die Android-ID, die mitda von deinem Handy bekommt, auf dem iPhone eine zufällige Kennung, die wir im Schlüsselbund ablegen und die auch nach dem Löschen der App bleibt, im Browser eine zufällige Kennung im Website-Speicher), die Plattform und wann das Gerät zuletzt genutzt wurde. In der App lassen wir außerdem von Apple (App Attest) bzw. Google (Play Integrity) bestätigen, dass die echte mitda-App auf einem echten Gerät läuft; dafür verarbeiten Apple bzw. Google Angaben zu deinem Gerät. So erkennen wir Mehrfachkonten, gefälschte Standorte und umgangene Sperren und halten Deals und Abstimmungen fair (Art. 6 Abs. 1 lit. f DSGVO). Auffällige Vorgänge, etwa ein gefälschter Standort beim Aktivieren eines Deals, protokollieren wir mit Konto und Geräte-Prüfwert und löschen sie nach 90 Tagen. Sperren wir ein Konto wegen eines Verstoßes, speichern wir die Sperre mit dem Geräte-Prüfwert und einem Prüfwert der E-Mail-Adresse bzw. des Apple- oder Google-Kontos, beide berechnet wie oben, auch über die Löschung des Kontos hinaus, damit sie nicht mit einem neuen Konto umgangen wird.',
      'Wie viele mitda nutzen: Damit wir wissen, wie viele Geräte mitda nutzen, wie viele gerade aktiv sind und wie viele wiederkommen, meldet sich die App oder Website bei unserem Server: beim Öffnen, wenn du dich an- oder abmeldest und sonst höchstens alle zehn Minuten, solange sie offen ist. Wir speichern dazu pro Gerät einen eigenen Prüfwert (berechnet wie oben aus der Geräte-Kennung, aber anders als der Prüfwert gegen Missbrauch), die Plattform, die App-Version, die gewählte Region, wann das Gerät zum ersten und zuletzt aktiv war und ob gerade jemand angemeldet ist. Bist du angemeldet, schickt die App dafür deine Anmeldung mit; wir speichern daraus nur Ja oder Nein, nicht, wer du bist. Dein Konto, deine IP-Adresse und was du in der App tust, stehen nicht in dem Eintrag. Daraus bilden wir Zahlen pro Tag, Woche und Monat. Das brauchen wir, um zu sehen, ob mitda genutzt wird, und um Places zeigen zu können, wie viele Menschen mitda erreicht (Art. 6 Abs. 1 lit. f DSGVO). Den Eintrag löschen wir, wenn das Gerät 90 Tage nicht aktiv war; die Zahlen bleiben. Du kannst das Zählen in den Einstellungen ausschalten („Nutzung mitzählen“), auch ohne Konto: Dann meldet sich dein Gerät nicht mehr, wir zählen auch nicht mehr mit, was du in der App öffnest oder nutzt (Abschnitt 6), und wir löschen den Eintrag deines Geräts. Installierst du die App neu oder löschst die Website-Daten, ist das Zählen wieder an.',
      'Neue Funktionen und Varianten: Neue Funktionen schalten wir manchmal erst für einen Teil der Nutzer frei, und manchmal testen wir zwei Varianten einer Sache, um zu sehen, welche besser funktioniert. Dazu fragt die App beim Start unseren Server, was für dein Gerät gilt, und schickt dabei die Geräte-Kennung (bist du angemeldet, zählt stattdessen dein Konto), die Plattform, die App-Version und die gewählte Region mit. Daraus wird nur berechnet, was für dich gilt; gespeichert wird davon auf unserem Server nichts. Bei einem Test zählen wir pro Tag nur, wie oft jede Variante gezeigt wurde und wie oft danach etwas genutzt wurde, ohne festzuhalten, wer was gesehen oder getan hat (Art. 6 Abs. 1 lit. f DSGVO: mitda verbessern und Neues sicher einführen).',
      'Meldest du uns über „Stimmt was nicht?“ eine falsche Angabe oder einen problematischen Inhalt, speichern wir den Grund, deine Notiz und, wenn du angemeldet bist, den Bezug zu deinem Konto. Deinen Namen und deine E-Mail-Adresse speichern wir nur, wenn du sie bei der Meldung eines unangemessenen oder rechtswidrigen Inhalts angibst, dazu deine Erklärung, dass die Angaben nach bestem Wissen stimmen: um die Meldung einordnen zu können, dir den Eingang zu bestätigen und dir per E-Mail zu sagen, was wir entschieden haben (Art. 16 DSA, Art. 6 Abs. 1 lit. c DSGVO; im Übrigen Art. 6 Abs. 1 lit. f DSGVO: richtige Angaben in mitda). Der betroffene Place sieht Meldungen zu falschen Angaben, aber nie, von wem sie stammen. Namen und E-Mail-Adresse löschen wir, sobald die Meldung erledigt ist, die Meldung selbst sechs Monate danach. Löschst du dein Konto, bleibt die Meldung ohne Bezug zu dir. Gegen Missbrauch zählen wir Meldungen pro Konto oder, ohne Konto, pro IP-Adresse, die wir dafür nur als Prüfwert wie oben speichern; den Zähler löschen wir nach einem Tag.',
      'Ist deine Version von mitda zu alt, zeigt die App einen Hinweis mit dem Weg zum Update. Auf dem iPhone fragt sie dafür bei Bedarf einmal bei Apple nach der Seite von mitda im App Store. Apple erfährt dabei deine IP-Adresse und dass es um mitda geht, sonst nichts (Art. 6 Abs. 1 lit. f DSGVO).',
      'Wetterdaten, Fotos und Vorschauen verlinkter Artikel und Posts holt unser Server selbst ab. Dabei gibt er keine Daten von dir weiter. Alle Bilder in mitda kommen von unserem eigenen Server.',
    ],
  },
  {
    heading: '3. Was auf deinem Gerät gespeichert wird',
    body: [
      'Damit mitda funktioniert, speichern wir einige Angaben auf deinem Gerät (im App-Speicher oder im Browser): eine zufällige Gast-Kennung (damit deine Stimme dir zugeordnet bleibt), den Namen, den du beim Abstimmen angibst, auf Wunsch Geburtsmonat und -jahr, deine Anmeldung und deine Einstellungen (Darstellung, Sprache, Haptik), dazu welche Funktionen und Varianten für dein Gerät gelten (damit mitda beim nächsten Start gleich richtig aussieht). Im Browser merken wir uns außerdem in einem Cookie ohne Kennung, dass du schon einmal im Feed warst, damit mitda.de dir beim nächsten Mal gleich den Feed zeigt statt der Startseite.',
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
      'In deinem Konto speichern wir: Name, Interessen, auf Wunsch Geburtsmonat und -jahr (nie den Tag), ob du den Wochenend-Drop willst, ob deine Crew sieht, was du dir merkst, was du mit „Weniger davon“ seltener sehen willst und welcher Fassung der Nutzungsbedingungen du wann zugestimmt hast.',
      'Was du in der App tust, speichern wir, damit es funktioniert: deine Listen, Pläne und Stimmen, Places, denen du folgst, offene Runden, eingelöste Deals und deine Mitteilungen in der App.',
      'Rechtsgrundlage ist der Nutzungsvertrag mit dir (Art. 6 Abs. 1 lit. b DSGVO). Die Daten bleiben gespeichert, bis du dein Konto löschst, soweit unten keine kürzere Frist steht.',
    ],
  },
  {
    heading: '6. „Für dich“: wie wir sortieren',
    body: [
      'Für das Highlight oben und die Reihe „Für dich“ wählen wir Events und Places nach deinen Interessen, danach, ob sie zu deinem Alter passen, und danach, welchen Places du folgst. Das ist eine Form von Profiling. Es geschieht nur in mitda, es hat keine rechtlichen oder ähnlich erheblichen Folgen für dich, und es entscheidet nicht automatisch über dich im Sinne von Art. 22 DSGVO. Darunter zeigt mitda immer alles nach Zeit sortiert, ohne Auswahl. Deine Interessen änderst oder löschst du unter Konto. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.',
      '„Beliebt“ und „Gerade angesagt“ berechnen wir aus Zahlen: wie oft Einträge gemerkt, geplant, eingelöst und geöffnet wurden. Aufrufe zählen wir nur pro Eintrag und Tag, ohne Bezug zu dir, und löschen die Zahlen nach fünf Wochen (Art. 6 Abs. 1 lit. f DSGVO).',
      'Um mitda zu verbessern, zählen wir außerdem, wie oft „Für dich“ gezeigt und geöffnet wird, wie oft die Schritte auf Abstimmungsseiten genutzt werden und wie oft Bereiche und Funktionen der App geöffnet werden (zum Beispiel die Karte, die Suche oder das Teilen): nur als Zahl pro Tag, ohne Kennung, ohne IP-Adresse und ohne Bezug zu dir. Schaltest du „Nutzung mitzählen“ in den Einstellungen aus, zählt dein Gerät hier und bei den Aufrufen nicht mehr mit.',
    ],
  },
  {
    heading: '7. Crew, offene Runden und Listen',
    body: [
      'Crew: Deine Crew sind die Leute mit Konto, mit denen du über Abstimmungslinks geplant hast. Wir berechnen sie jedes Mal neu und speichern sie nicht. Gespeichert wird nur, wen du aus deiner Crew entfernt hast.',
      'Crew-Link: Du kannst Leute auch mit deinem Crew-Link oder dem QR-Code dazu in deine Crew holen. Wer ihn öffnet, sieht deinen Vornamen. Nimmt jemand an, speichern wir die Verbindung zwischen euch beiden, bis einer den anderen entfernt oder sein Konto löscht.',
      'Merken in der Crew: Deine Crew sieht deinen Vornamen bei Events und Places, die du dir gemerkt oder für die du gestimmt hast („hat’s auf dem Schirm“), und bei Places und Veranstaltern, denen du folgst („Maya folgt“). Das machen wir, weil gemeinsames Planen der Kern von mitda ist und deine Crew damit rechnet (berechtigtes Interesse, Art. 6 Abs. 1 lit. f DSGVO). Du kannst das unter Konto jederzeit ausschalten.',
      'Offene Runden: Wer eine Runde aufmacht, sieht die Vornamen der Leute, die mitwollen. Wer dabei ist, sieht die Vornamen der anderen in der Runde. Runden sehen nur Leute aus derselben Altersgruppe (unter 18 oder ab 18). Runden löschen wir einen Tag nach dem Event (Art. 6 Abs. 1 lit. b DSGVO).',
      'Listen: Eine Liste sieht nur, wer den Link dazu hat. Den Link teilst nur du.',
    ],
  },
  {
    heading: '8. Alter',
    body: [
      'Bei Deals mit Alkohol und Events mit Altersgrenze fragen wir einmal nach Geburtsmonat und -jahr. Damit zeigen wir dir nur Angebote, die für dich erlaubt sind, und trennen offene Runden nach Altersgruppen. Rechtsgrundlagen: Art. 6 Abs. 1 lit. b DSGVO und unser berechtigtes Interesse am Jugendschutz (Art. 6 Abs. 1 lit. f DSGVO).',
      'Die Angabe bleibt auf deinem Gerät oder, wenn du angemeldet bist, in deinem Konto. Du kannst sie jederzeit ändern oder entfernen. Places prüfen das Alter vor Ort selbst. Sie erfahren dein Geburtsdatum über mitda nicht.',
    ],
  },
  {
    heading: '9. Deals einlösen',
    body: [
      'Sicherst du einen Deal, speichern wir, welcher Deal es war, wann und für wie viele Personen. So halten wir die Grenzen ein: einmal pro Nacht oder seltener, wenn der Place das so eingestellt hat. Damit das auch mit einem zweiten Konto gilt, speichern wir dazu den Geräte-Prüfwert (Abschnitt 2) (Art. 6 Abs. 1 lit. b und f DSGVO). Der Place sieht Zahlen, also wie viele Gruppen wie groß waren. Nur in den 10 Minuten, in denen du den Deal vorzeigst, sieht das Team die ersten zwei Buchstaben deines Vornamens, damit es Gruppen auseinanderhalten kann.',
      'Aktivierst du einen Deal im Place, schickt die App deinen Standort einmal an uns. Wir prüfen damit nur, ob du wirklich vor Ort bist (höchstens 150 m entfernt) und ob die Angabe echt wirkt. Den Standort speichern wir nicht, nur das Ergebnis: Wirkt er auffällig, sieht das Team das beim Vorzeigen, und wir protokollieren es (Abschnitt 2) (Art. 6 Abs. 1 lit. b und f DSGVO). Ohne Standortfreigabe kannst du Deals ansehen und sichern, aber nicht aktivieren.',
      'Nach 90 Tagen entfernen wir von eingelösten Deals den Bezug zu deinem Konto und den Geräte-Prüfwert. Übrig bleibt nur, wann welcher Deal für wie viele Personen eingelöst wurde. Das bewahren wir drei Jahre auf, um den Places zeigen zu können, was mitda bringt (Art. 6 Abs. 1 lit. f DSGVO). Nur wenn ein Place einen Deal pro Person auf Dauer begrenzt (etwa „einmal pro Person“), bleibt der Bezug, solange es den Deal gibt; sonst ließe sich die Grenze umgehen. Löschst du dein Konto früher, bleibt bis dahin nur der Geräte-Prüfwert daran, damit Grenzen nicht mit einem neuen Konto umgangen werden.',
    ],
  },
  {
    heading: '10. Mitteilungen',
    body: [
      'Push-Mitteilungen bekommst du nur, wenn du sie in deinem Handy erlaubst. Dann speichern wir eine Gerätekennung (Push-Token). Mitteilungen gibt es zum Beispiel, wenn jemand in deine Runde will, ein Place, dem du folgst, etwas Neues hat oder der Wochenend-Drop da ist. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, für den Zugriff auf das Gerät § 25 Abs. 2 Nr. 2 TDDDG.',
      'Zugestellt werden Mitteilungen über den Push-Dienst von Expo (650 Industries, Inc., USA) und von dort über Apple (Apple Push Notification Service) oder Google (Firebase Cloud Messaging). Dabei werden die Gerätekennung und der Text der Mitteilung übermittelt. Für die Übermittlung in die USA haben wir mit Expo die Standardvertragsklauseln der EU-Kommission vereinbart (Art. 46 Abs. 2 lit. c DSGVO).',
      'Den Wochenend-Drop schaltest du unter Konto aus, alle Mitteilungen in den Einstellungen deines Handys. Beim Abmelden und beim Löschen deines Kontos löschen wir die Gerätekennung.',
    ],
  },
  {
    heading: '11. E-Mails',
    body: [
      'Login-Links, Hinweise für Places sowie Eingangsbestätigungen und Entscheidungen zu Meldungen versenden wir über Resend (Resend, Inc., USA). Resend verarbeitet dafür deine E-Mail-Adresse und den Inhalt der E-Mail. Mit Resend haben wir einen Vertrag zur Auftragsverarbeitung und die Standardvertragsklauseln der EU-Kommission geschlossen (Art. 28 und Art. 46 Abs. 2 lit. c DSGVO). Newsletter oder Werbung per E-Mail verschicken wir nicht.',
      'Warteliste: Solange mitda noch nicht im App Store und bei Google Play ist, kannst du auf der Startseite deine E-Mail-Adresse eintragen. Wir schicken dir dann einen Bestätigungslink; erst wenn du ihn öffnest, stehst du auf der Liste (Einwilligung, Art. 6 Abs. 1 lit. a DSGVO). Die Warteliste ist für Menschen ab 16 Jahren. Ohne Bestätigung löschen wir die Adresse nach 48 Stunden. Wir schreiben dir genau eine E-Mail, wenn die App da ist, und löschen die Adresse danach. Über den Link in der Bestätigungsmail oder per Nachricht an uns kannst du deine Einwilligung jederzeit widerrufen.',
    ],
  },
  {
    heading: '12. Karten',
    body: [
      'Auf dem iPhone zeigt Apple Karten die Karte. Auf Android und im Browser laden wir Kartenkacheln von OpenFreeMap. Dabei erfährt der jeweilige Kartendienst (Apple bzw. OpenFreeMap) deine IP-Adresse und welchen Kartenausschnitt du ansiehst, sonst nichts. Das ist nötig, um dir die Karte zu zeigen, die du öffnest (Art. 6 Abs. 1 lit. f DSGVO).',
      'Deinen Standort fragen wir nur ab, wenn du „In der Nähe“ oder den Standort-Knopf auf der Karte antippst und es deinem Gerät erlaubst. Die App rechnet damit auf deinem Gerät aus, wie weit es bis zu einem Event oder Place ist, und zeigt dir auf der Karte, wo du bist. Dein Standort bleibt dabei auf deinem Gerät: Wir senden ihn nicht an unsere Server und speichern ihn nicht. Das Auslesen ist nötig für die Funktion, die du damit aufrufst (§ 25 Abs. 2 Nr. 2 TDDDG). Die Freigabe kannst du jederzeit in den Einstellungen deines Geräts zurücknehmen.',
      '„Wie komm ich heim?“: Dein Zuhause (Adresse, Haltestelle oder Ort) speichern wir nur auf deinem Gerät. Für eine Antwort schickt die App die Koordinaten des Places und deines Zuhauses an unseren eigenen Fahrplan-Server; wir speichern sie dabei nicht. Tippst du „Meinen Standort verwenden“, senden wir deinen Standort einmal an diesen Server, um die nächste Adresse zu finden, und speichern ihn nicht. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.',
      'Schaltest du „Heimweg begleiten“ ein, speichern wir bis wenige Stunden nach dem Abend: die Koordinaten deines Zuhauses auf etwa 100 m gerundet (ohne Adresse), den Ort und die Zeit, die gefundene Verbindung und die Gerätekennung für Mitteilungen. Damit prüfen wir am Abend die Verbindung und schicken dir die Erinnerung (Abschnitt 10). Auf dem iPhone geht die Anzeige auf dem Sperrbildschirm über Apple (Apple Push Notification Service). Schaltest du es aus, löschen wir die Daten sofort. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.',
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
      'Places können sich auch ohne Konto über das Formular auf mitda.de/for-places anmelden. Dann speichern wir Name des Places, Adresse, Ansprechperson, E-Mail-Adresse, auf Wunsch Telefonnummer und Nachricht, schicken eine Eingangsbestätigung und nach unserer Prüfung entweder einen Einladungslink für das Konto oder eine Absage (Art. 6 Abs. 1 lit. b DSGVO, Anbahnung eines Vertrags). Nehmen wir den Place auf, bleiben die Kontaktangaben beim Place, solange er bei mitda ist. Eine abgelehnte Anfrage löschen wir nach sechs Monaten.',
      'Places, die schon in mitda stehen, sprechen wir persönlich oder per Post an und nennen ihnen eine eigene Seite (mitda.de/claim/…). Dafür notieren wir zum Place, wann und auf welchem Weg wir ihn angesprochen haben, eine Ansprechperson, wenn wir sie kennen, und wann die Seite zum ersten Mal geöffnet wurde (ohne Angaben dazu, wer sie geöffnet hat). Antwortet jemand dort auf die Frage nach der Bildfreigabe, speichern wir die Antwort, den angegebenen Namen, auf Wunsch den Namen eines Fotografen, den Zeitpunkt und die Fassung des Textes. Das brauchen wir, um die Freigabe nachweisen und eine Ablehnung einhalten zu können (Art. 6 Abs. 1 lit. b und lit. f DSGVO). Wir löschen diese Angaben drei Jahre nach dem Ende der Freigabe; eine Ablehnung merken wir uns, solange der Place in mitda steht, damit seine Bilder draußen bleiben.',
      'Einige Texte bearbeitet für uns eine KI von Anthropic (Anthropic Ireland, Limited, Irland): Sie übersetzt Beschreibungen, schreibt auf Wunsch einen Entwurf oder einen Text zum Posten und liest Öffnungszeiten aus einem Text, den du einfügst. Dafür schicken wir ihr diesen Text, deine Notizen für den Entwurf und Angaben zum Place oder Event, aber nicht deinen Namen, deine E-Mail-Adresse oder andere Daten aus deinem Konto. Schreib deshalb nichts Persönliches über andere hinein. Außerdem liest die KI öffentliche Webseiten und Beiträge von Places und Veranstaltern und sieht öffentliche Fotos der Places an, damit wir ihre Events zeigen können. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, für die öffentlichen Seiten und die Übersetzungen Art. 6 Abs. 1 lit. f DSGVO (vollständige und verständliche Einträge).',
      'Anthropic verarbeitet die Texte auch in den USA. Es gelten ein Vertrag zur Auftragsverarbeitung und die Standardvertragsklauseln der EU-Kommission (Art. 28 und Art. 46 Abs. 2 lit. c DSGVO). Anthropic trainiert damit keine KI-Modelle und löscht die Texte in der Regel nach 30 Tagen, länger bleiben sie nur bei Verdacht auf Missbrauch oder wenn ein Gesetz es verlangt.',
    ],
  },
  {
    heading: '15. Wer deine Daten bekommt',
    body: [
      'Nur die oben genannten Dienstleister (Hetzner, Expo, Resend, Anthropic), Apple und Google für Anmeldung, Geräteprüfung (Abschnitt 2) und Mitteilungen, und die Kartendienste. Hetzner, Expo, Resend und Anthropic arbeiten nach unserer Weisung. Andere Nutzer sehen nur das, was in den Abschnitten 4 und 7 steht. Behörden erhalten Daten nur, wenn wir gesetzlich dazu verpflichtet sind.',
    ],
  },
  {
    heading: '16. Löschen',
    body: [
      'Unter Konto → Konto löschen löschst du dein Konto sofort, mit Anmeldedaten, Profil, Stimmen, Listen, Runden, Folgen, Anfragen, „Wie war’s?“-Einträgen, Geräten und Gerätekennungen. Ausnahmen: Eingelöste Deals bleiben ohne Bezug zu deinem Konto (Abschnitt 9). Protokolle auffälliger Vorgänge laufen nach 90 Tagen aus, Sperren bleiben bestehen (Abschnitt 2). Pläne, die du erstellt hast, bleiben für die anderen bis zur automatischen Löschung nach 90 Tagen sichtbar, ebenfalls ohne Bezug zu dir. Bist du der letzte Inhaber eines Places, übergib den Place bitte vorher an jemand anderen aus dem Team.',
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
      'Nein. Du kannst mitda ohne Konto und ohne Angaben nutzen. Manche Funktionen gehen aber nur mit bestimmten Angaben: Zum Abstimmen brauchst du einen Namen, für offene Runden ein Konto mit Vornamen und Alter, für Deals mit Alkohol dein Alter.',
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

export const CreditsScreen = () => <LegalPage title={t('settings.credits')} blocks={CREDITS} dated={false} />;
export const ImprintScreen = () => <LegalPage title={t('settings.imprint')} blocks={IMPRINT} />;
export const PrivacyScreen = () => <LegalPage title={t('settings.privacy')} blocks={PRIVACY} />;
// A soft hyphen, so the long German title breaks into two full-size lines ("Nutzungs-/bedingungen"), never mid-syllable.
const soft = (s: string) => s.replace('bedingungen', '\u00ADbedingungen');
export const TermsScreen = () => <LegalPage title={soft(t('settings.terms'))} blocks={TERMS} />;
export const PartnersScreen = () => <LegalPage title={soft(t('settings.partners'))} blocks={PARTNERS} />;
