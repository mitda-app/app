import { Stack } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { ScreenTitle } from '@/components/screen-title';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, space } from '@/constants/theme';
import { t } from '@/i18n';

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
const UPDATED = 'November 2026';

type Block = { heading?: string; body: string[] };

/**
 * One legal text: the title as the hero, then headed paragraphs. The texts are German only: the German version is the
 * binding one, and a translation could disagree with it.
 */
function LegalPage({ title, blocks }: { title: string; blocks: Block[] }) {
  return (
    <ThemedView style={{ flex: 1 }}>
      <Stack.Screen options={{ title, headerTitle: '' }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.lg, gap: space.xl, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' }}>
        <View style={{ gap: space.xs }}>
          <ScreenTitle>{title}</ScreenTitle>
          <ThemedText variant="subhead" tone="secondaryLabel">
            {t('legal.updated', { date: UPDATED })}
          </ThemedText>
        </View>
        {blocks.map((b, i) => (
          <View key={i} style={{ gap: space.sm }}>
            {b.heading ? (
              <ThemedText variant="headline" accessibilityRole="header">
                {b.heading}
              </ThemedText>
            ) : null}
            {b.body.map((p, j) => (
              <ThemedText key={j} selectable>
                {p}
              </ThemedText>
            ))}
          </View>
        ))}
      </ScrollView>
    </ThemedView>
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
      'Events, Deals und Angaben zu Orten stammen zum Teil von den Places und Veranstaltern selbst. Wir prüfen sie vor der Veröffentlichung, können aber nicht für jede Angabe garantieren. Wenn dir ein falscher oder rechtswidriger Inhalt auffällt, nutze bitte „Stimmt was nicht?“ auf der jeweiligen Seite oder schreib uns. Wir kümmern uns zeitnah darum.',
    ],
  },
  {
    heading: 'Quellen',
    body: [
      'Kartendaten © OpenStreetMap-Mitwirkende (ODbL), Kartenkacheln von OpenFreeMap.',
      'Öffnungszeiten zum Teil aus OpenStreetMap, © OpenStreetMap-Mitwirkende (ODbL). Wo das so ist, steht es beim Ort.',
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
      'Kurz gesagt: Du kannst mitda ohne Konto nutzen. Wir haben keine Werbung, keine Tracker und keine Analyse-Tools, und wir verkaufen keine Daten. Unser Server steht in Deutschland.',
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
      'Um Abstimmungen vor Spam zu schützen, speichern wir außerdem einen Zähler. Der enthält nicht deine IP-Adresse, sondern einen verschlüsselten Wert (Hash), aus dem sie sich nicht zurückrechnen lässt. Er wird nach einem Tag gelöscht.',
      'Meldest du uns über „Stimmt was nicht?“ eine falsche Angabe oder einen problematischen Inhalt, speichern wir den Grund, deine Notiz und, wenn du angemeldet bist, den Bezug zu deinem Konto. Deine E-Mail-Adresse speichern wir nur, wenn du sie bei der Meldung eines unangemessenen oder rechtswidrigen Inhalts angibst: um dir den Eingang zu bestätigen und dir zu sagen, was wir entschieden haben (Art. 16 DSA, Art. 6 Abs. 1 lit. c DSGVO; im Übrigen Art. 6 Abs. 1 lit. f DSGVO: richtige Angaben in mitda). Der betroffene Place sieht Meldungen zu falschen Angaben, aber nie, von wem sie stammen. Die E-Mail-Adresse löschen wir, sobald die Meldung erledigt ist, die Meldung selbst sechs Monate danach. Löschst du dein Konto, bleibt die Meldung ohne Bezug zu dir. Gegen Missbrauch zählen wir Meldungen pro Konto oder, ohne Konto, pro IP-Adresse, die wir dafür nur als gekürzten Hashwert speichern; den Zähler löschen wir nach einem Tag.',
      'Wetterdaten, Fotos und Vorschauen verlinkter Artikel und Posts holt unser Server selbst ab. Dabei gibt er keine Daten von dir weiter. Alle Bilder in mitda kommen von unserem eigenen Server.',
    ],
  },
  {
    heading: '3. Was auf deinem Gerät gespeichert wird',
    body: [
      'Damit mitda funktioniert, speichern wir einige Angaben auf deinem Gerät (im App-Speicher oder im Browser): eine zufällige Gast-Kennung (damit deine Stimme dir zugeordnet bleibt), den Namen, den du beim Abstimmen angibst, auf Wunsch Geburtsmonat und -jahr, deine Anmeldung und deine Einstellungen (Darstellung, Sprache, Haptik). Im Browser merken wir uns außerdem in einem Cookie ohne Kennung, dass du schon einmal im Feed warst, damit mitda.de dir beim nächsten Mal gleich den Feed zeigt statt der Startseite.',
      'Diese Speicherung ist unbedingt erforderlich, um dir die Funktionen bereitzustellen, die du nutzt (§ 25 Abs. 2 Nr. 2 TDDDG). Cookies für Werbung oder Statistik setzen wir nicht. Du kannst die Daten jederzeit löschen, indem du die App löschst oder die Website-Daten im Browser entfernst.',
    ],
  },
  {
    heading: '4. Abstimmen über einen Link',
    body: [
      'Teilt jemand einen Abstimmungslink mit dir, kannst du ohne Konto abstimmen. Wir speichern dann den Namen, den du angibst, deine Stimmen und deine Gast-Kennung. Alle, die den Link haben, sehen deinen Namen und wofür du gestimmt hast. Gib deshalb gern nur deinen Vornamen oder einen Spitznamen an.',
      'Rechtsgrundlage ist die Teilnahme an der Abstimmung, die du nutzt (Art. 6 Abs. 1 lit. b DSGVO). Pläne und alle Stimmen dazu löschen wir automatisch 90 Tage nach dem Erstellen.',
    ],
  },
  {
    heading: '5. Mit Konto',
    body: [
      'Du meldest dich mit einem Login-Link per E-Mail, mit Apple oder mit Google an. Wir speichern deine E-Mail-Adresse, deinen Namen und die Kennung des Anmeldedienstes. Meldest du dich mit Apple oder Google an, erfährt der jeweilige Anbieter, dass du dich bei mitda anmeldest. Dafür gelten zusätzlich die Datenschutzbestimmungen von Apple bzw. Google.',
      'In deinem Profil speichern wir: Name, Interessen, auf Wunsch Geburtsmonat und -jahr (nie den Tag), ob du den Wochenend-Drop willst und ob deine Crew sieht, was du dir merkst.',
      'Was du in der App tust, speichern wir, damit es funktioniert: deine Listen, Pläne und Stimmen, Places, denen du folgst, offene Runden und eingelöste Deals.',
      'Rechtsgrundlage ist der Nutzungsvertrag mit dir (Art. 6 Abs. 1 lit. b DSGVO). Die Daten bleiben gespeichert, bis du dein Konto löschst, soweit unten keine kürzere Frist steht.',
    ],
  },
  {
    heading: '6. „Für dich“: wie wir sortieren',
    body: [
      'Für das Highlight oben und die Reihe „Für dich“ wählen wir Events und Orte nach deinen Interessen, danach, ob sie zu deinem Alter passen, und danach, welchen Places du folgst. Das ist eine Form von Profiling. Es geschieht nur in mitda, es hat keine rechtlichen oder ähnlich erheblichen Folgen für dich, und es entscheidet nicht automatisch über dich im Sinne von Art. 22 DSGVO. Darunter zeigt mitda immer alles nach Zeit sortiert, ohne Auswahl. Deine Interessen änderst oder löschst du unter Konto. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.',
      '„Beliebt“ und „Gerade angesagt“ berechnen wir aus Zahlen: wie oft Einträge gemerkt, geplant, eingelöst und geöffnet wurden. Aufrufe zählen wir nur pro Eintrag und Tag, ohne Bezug zu dir (Art. 6 Abs. 1 lit. f DSGVO).',
    ],
  },
  {
    heading: '7. Crew, offene Runden und Listen',
    body: [
      'Crew: Deine Crew sind die Leute mit Konto, mit denen du über Abstimmungslinks geplant hast. Wir berechnen sie jedes Mal neu und speichern sie nicht. Gespeichert wird nur, wen du aus deiner Crew entfernt hast.',
      'Merken in der Crew: Deine Crew sieht deinen Vornamen bei Events und Orten, die du dir gemerkt oder für die du gestimmt hast („hat’s auf dem Schirm“). Das machen wir, weil gemeinsames Planen der Kern von mitda ist und deine Crew damit rechnet (berechtigtes Interesse, Art. 6 Abs. 1 lit. f DSGVO). Du kannst das unter Konto jederzeit ausschalten.',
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
      'Sicherst du einen Deal, speichern wir, welcher Deal es war, wann und für wie viele Personen. So halten wir die Grenzen ein, die der Place gesetzt hat, etwa einmal pro Woche (Art. 6 Abs. 1 lit. b DSGVO). Der Place sieht Zahlen, also wie viele Gruppen wie groß waren. Nur in den 10 Minuten, in denen du den Deal vorzeigst, sieht das Team die ersten zwei Buchstaben deines Vornamens, damit es Gruppen auseinanderhalten kann.',
      'Aktivierst du einen Deal im Place, schickt die App deinen Standort einmal an uns. Wir prüfen damit nur, ob du wirklich vor Ort bist (höchstens 150 m entfernt), und speichern ihn nicht (Art. 6 Abs. 1 lit. b DSGVO). Ohne Standortfreigabe kannst du Deals ansehen und sichern, aber nicht aktivieren.',
      'Wir bewahren eingelöste Deals drei Jahre auf, um mit den Places abrechnen und ihnen zeigen zu können, was mitda bringt (Art. 6 Abs. 1 lit. f DSGVO). Löschst du dein Konto vorher, bleiben nur die Zahlen ohne Bezug zu dir.',
    ],
  },
  {
    heading: '10. Mitteilungen',
    body: [
      'Push-Mitteilungen bekommst du nur, wenn du sie in deinem Handy erlaubst. Dann speichern wir eine Gerätekennung (Push-Token). Mitteilungen gibt es zum Beispiel, wenn jemand in deine Runde will, ein Place, dem du folgst, etwas Neues hat oder der Wochenend-Drop da ist. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, für den Zugriff auf das Gerät § 25 Abs. 2 Nr. 2 TDDDG.',
      'Zugestellt werden Mitteilungen über den Push-Dienst von Expo (650 Industries, Inc., USA) und von dort über Apple oder Google. Dabei werden die Gerätekennung und der Text der Mitteilung übermittelt. Für die Übermittlung in die USA haben wir mit Expo die Standardvertragsklauseln der EU-Kommission vereinbart (Art. 46 Abs. 2 lit. c DSGVO).',
      'Den Wochenend-Drop schaltest du unter Konto aus, alle Mitteilungen in den Einstellungen deines Handys. Beim Abmelden und beim Löschen deines Kontos löschen wir die Gerätekennung.',
    ],
  },
  {
    heading: '11. E-Mails',
    body: [
      'Login-Links, Hinweise für Places und Eingangsbestätigungen für Meldungen versenden wir über Resend (Resend, Inc., USA). Resend verarbeitet dafür deine E-Mail-Adresse und den Inhalt der E-Mail. Mit Resend haben wir einen Vertrag zur Auftragsverarbeitung und die Standardvertragsklauseln der EU-Kommission geschlossen (Art. 28 und Art. 46 Abs. 2 lit. c DSGVO). Newsletter oder Werbung per E-Mail verschicken wir nicht.',
      'Warteliste: Solange mitda noch nicht im App Store und bei Google Play ist, kannst du auf der Startseite deine E-Mail-Adresse eintragen. Wir schicken dir dann einen Bestätigungslink; erst wenn du ihn öffnest, stehst du auf der Liste (Einwilligung, Art. 6 Abs. 1 lit. a DSGVO). Ohne Bestätigung löschen wir die Adresse nach 48 Stunden. Wir schreiben dir genau eine E-Mail, wenn die App da ist, und löschen die Adresse danach. Über den Link in der Bestätigungsmail oder per Nachricht an uns kannst du deine Einwilligung jederzeit widerrufen.',
    ],
  },
  {
    heading: '12. Karten',
    body: [
      'Auf dem iPhone zeigt Apple Karten die Karte. Auf Android und im Browser laden wir Kartenkacheln von OpenFreeMap. Dabei erfährt der Kartendienst deine IP-Adresse und welchen Kartenausschnitt du ansiehst, sonst nichts. Das ist nötig, um dir die Karte zu zeigen, die du öffnest (Art. 6 Abs. 1 lit. f DSGVO).',
      'Deinen Standort fragen wir nur ab, wenn du „In der Nähe“ oder den Standort-Knopf auf der Karte antippst und es deinem Gerät erlaubst. Die App rechnet damit auf deinem Gerät aus, wie weit es bis zu einem Ort ist, und zeigt dir auf der Karte, wo du bist. Dein Standort bleibt dabei auf deinem Gerät: Wir senden ihn nicht an unsere Server und speichern ihn nicht. Das Auslesen ist nötig für die Funktion, die du damit aufrufst (§ 25 Abs. 2 Nr. 2 TDDDG). Die Freigabe kannst du jederzeit in den Einstellungen deines Geräts zurücknehmen.',
      '„Wie komm ich heim?“: Dein Zuhause (Adresse, Haltestelle oder Ort) speichern wir nur auf deinem Gerät. Für eine Antwort schickt die App die Koordinaten des Veranstaltungsorts und deines Zuhauses an unseren eigenen Fahrplan-Server; wir speichern sie dabei nicht. Tippst du „Mein Standort verwenden“, senden wir deinen Standort einmal an diesen Server, um die nächste Adresse zu finden, und speichern ihn nicht. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.',
      'Schaltest du „Heimweg begleiten“ ein, speichern wir bis wenige Stunden nach dem Abend: die Koordinaten deines Zuhauses auf etwa 100 m gerundet (ohne Adresse), den Ort und die Zeit, die gefundene Verbindung und die Gerätekennung für Mitteilungen. Damit prüfen wir am Abend die Verbindung und schicken dir die Erinnerung (Abschnitt 10). Auf dem iPhone geht die Anzeige auf dem Sperrbildschirm über Apple (Apple Push Notification Service). Schaltest du es aus, löschen wir die Daten sofort. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.',
    ],
  },
  {
    heading: '13. Für Places und Veranstalter',
    body: [
      'Fragst du an, einem Place beizutreten oder einen Eintrag zu übernehmen, speichern wir die Angaben aus dem Formular: Name des Places, Adresse, Ansprechperson, Telefon oder E-Mail und deine Nachricht. Gehörst du zum Team eines Places, speichern wir deine Rolle und protokollieren, wer was geändert hat. Das brauchen wir, um Anfragen zu prüfen und den Place zu verwalten (Art. 6 Abs. 1 lit. b DSGVO) und um bei Problemen nachvollziehen zu können, wer was getan hat (Art. 6 Abs. 1 lit. f DSGVO). Das Protokoll löschen wir nach drei Jahren.',
    ],
  },
  {
    heading: '14. Wer deine Daten bekommt',
    body: [
      'Nur die oben genannten Dienstleister (Hetzner, Expo, Resend), die Anmeldedienste Apple und Google, wenn du sie nutzt, und die Kartendienste. Hetzner, Expo und Resend arbeiten nach unserer Weisung. Andere Nutzer sehen nur das, was in den Abschnitten 4 und 7 steht. Behörden erhalten Daten nur, wenn wir gesetzlich dazu verpflichtet sind.',
    ],
  },
  {
    heading: '15. Löschen',
    body: [
      'Unter Konto → Konto löschen löschst du dein Konto sofort, mit Anmeldedaten, Profil, Stimmen, Listen, Runden, Folgen, Anfragen und Gerätekennungen. Ausnahmen: Eingelöste Deals bleiben als Zahl ohne Bezug zu dir (Abschnitt 9). Pläne, die du erstellt hast, bleiben für die anderen bis zur automatischen Löschung nach 90 Tagen sichtbar, ebenfalls ohne Bezug zu dir. Bist du der letzte Inhaber eines Places, übergib den Place bitte vorher an jemand anderen aus dem Team.',
      'Daten auf deinem Gerät verschwinden, wenn du die App löschst oder die Website-Daten im Browser entfernst.',
    ],
  },
  {
    heading: '16. Deine Rechte',
    body: [
      'Du hast das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18) und Datenübertragbarkeit (Art. 20). Schreib uns dafür einfach eine E-Mail.',
      'Du kannst dich außerdem bei einer Datenschutz-Aufsichtsbehörde beschweren. Für uns zuständig ist die Sächsische Datenschutz- und Transparenzbeauftragte, Devrientstraße 5, 01067 Dresden.',
    ],
  },
  {
    heading: '17. Dein Widerspruchsrecht',
    body: [
      'Verarbeiten wir Daten auf Grundlage unseres berechtigten Interesses (Art. 6 Abs. 1 lit. f DSGVO), kannst du dem jederzeit widersprechen, wenn sich das aus deiner besonderen Situation ergibt (Art. 21 DSGVO). Wir verarbeiten die Daten dann nicht mehr, außer wir haben zwingende schutzwürdige Gründe, die deine Interessen überwiegen, oder wir brauchen sie, um Rechtsansprüche durchzusetzen oder abzuwehren. Eine E-Mail an uns genügt.',
    ],
  },
  {
    heading: '18. Musst du Daten angeben?',
    body: [
      'Nein. Du kannst mitda ohne Konto und ohne Angaben nutzen. Manche Funktionen gehen aber nur mit bestimmten Angaben: Zum Abstimmen brauchst du einen Namen, für offene Runden ein Konto mit Vornamen und Alter, für Deals mit Alkohol dein Alter.',
    ],
  },
  {
    heading: '19. Änderungen',
    body: [
      'Ändert sich mitda, passen wir diese Erklärung an. Das Datum oben zeigt den aktuellen Stand. Über wichtige Änderungen informieren wir dich in der App.',
    ],
  },
];

const TERMS: Block[] = [
  {
    heading: '1. Wer wir sind und worum es geht',
    body: [
      `mitda ist eine kostenlose App und Website für Events, Orte und Gruppen-Deals in Chemnitz. Anbieter ist die ${OPERATOR.name} („wir“, Kontakt im Impressum). Diese Bedingungen regeln, wie du mitda nutzen darfst. Sie gelten, sobald du mitda nutzt, mit oder ohne Konto.`,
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
      'Wir prüfen Einträge vor der Veröffentlichung, Zeiten, Preise und Angebote können sich aber kurzfristig ändern. Verbindlich ist, was der Place oder Veranstalter vor Ort bzw. auf seiner Seite angibt. Links führen zu fremden Seiten, für deren Inhalt wir nicht verantwortlich sind.',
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
      'Für jeden Deal gelten die Bedingungen, die in der App stehen, etwa Wochentage, Uhrzeiten, Gruppengröße und eine Höchstzahl pro Tag. Zeig den Code erst, wenn das Personal vor dir steht: Er gilt danach nur kurz und kann einmal genutzt werden. Pro Person kannst du einen Deal einmal am Tag einlösen.',
      'Alkohol gibt es nur im Rahmen des Jugendschutzgesetzes: Bier, Wein und Sekt ab 16, andere alkoholische Getränke ab 18. Der Place darf und muss das Alter vor Ort prüfen, zum Beispiel per Ausweis, und darf den Deal ablehnen, wenn die Bedingungen nicht erfüllt sind. Deine Altersangabe in mitda ersetzt diese Prüfung nicht.',
      'Hält sich ein Place nicht an seinen Deal, sag uns bitte Bescheid. Einen Anspruch gegen uns auf die Leistung des Places hast du nicht.',
    ],
  },
  {
    heading: '7. Abstimmungen, Listen und offene Runden',
    body: [
      'Abstimmungen und Listen sieht jeder, der den Link hat. Teile Links nur mit Leuten, die sie sehen sollen.',
      'Offene Runden bringen dich mit Leuten zusammen, die du vielleicht nicht kennst. Wir prüfen nicht, wer sie sind, und auch die Altersgruppen beruhen auf eigenen Angaben. Triff dich deshalb an öffentlichen Orten, sag jemandem, wo du bist, und geh, wenn sich etwas nicht gut anfühlt. Melde uns jedes Verhalten, das dir komisch vorkommt.',
    ],
  },
  {
    heading: '8. Regeln fürs Miteinander',
    body: [
      'In mitda ist nicht erlaubt:\n• falsche Angaben, vor allem zum Alter, und Konten für andere Personen\n• beleidigende, bedrohende, diskriminierende, sexuelle oder sonst rechtswidrige Namen, Listentitel oder Inhalte\n• Spam, Werbung ohne unsere Zustimmung und das Manipulieren von Abstimmungen\n• Codes zu teilen, zu kopieren oder Deals auf andere Weise zu missbrauchen\n• andere zu belästigen oder ihnen nachzustellen\n• mitda automatisiert auszulesen, zu überlasten oder Sicherheitsfunktionen zu umgehen',
    ],
  },
  {
    heading: '9. Melden und Moderation',
    body: [
      'Ist dir ein Inhalt aufgefallen, der rechtswidrig ist oder gegen diese Regeln verstößt, nutze „Stimmt was nicht?“ auf der jeweiligen Seite oder schreib uns eine E-Mail. Erkläre kurz, worum es geht und warum, und sag uns, wo genau der Inhalt zu finden ist. Wir prüfen jede Meldung zeitnah, sorgfältig und unvoreingenommen und sagen dir, was wir entschieden haben, wenn du uns eine Kontaktmöglichkeit gibst.',
      'Wir prüfen Inhalte von Places und Veranstaltern vor der Veröffentlichung von Hand. Wir setzen keine automatische Moderation ein. Verstößt ein Inhalt gegen das Recht oder diese Bedingungen, können wir ihn ablehnen, entfernen oder seine Sichtbarkeit einschränken und bei schweren oder wiederholten Verstößen Konten sperren. Dabei berücksichtigen wir die Interessen aller Beteiligten, auch die Meinungsfreiheit.',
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
      `Diese Bedingungen gelten für Places, Veranstalter, Vereine und Initiativen („Partner“), die bei mitda Orte, Events oder Deals einstellen oder verwalten. Vertragspartner ist die ${OPERATOR.name} („wir“). Ergänzend gelten die Nutzungsbedingungen. Wer für einen Partner handelt, versichert, dazu berechtigt zu sein.`,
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
      'Ihr seid für eure Inhalte verantwortlich: Texte, Bilder, Zeiten, Preise, Altersgrenzen und Deals. Sie müssen stimmen, aktuell sein und dürfen nicht gegen Rechte Dritter oder Gesetze verstoßen, etwa das Urheberrecht, das Wettbewerbsrecht oder das Jugendschutzgesetz. Preise gebt ihr als Endpreise inklusive Umsatzsteuer an. Fällt ein Event aus oder ändert sich etwas, passt ihr den Eintrag unverzüglich an oder sagt es uns.',
      'Bilder und Texte stellt ihr nur ein, wenn ihr die nötigen Rechte daran habt, auch von abgebildeten Personen. Fügt ihr einen Bildlink ein, speichern wir eine Kopie des Bildes auf unserem Server.',
    ],
  },
  {
    heading: '5. Nutzungsrechte',
    body: [
      'Ihr räumt uns an euren Inhalten ein einfaches, kostenloses, räumlich unbeschränktes Recht ein, sie in mitda zu zeigen: in App und Website, in Teilen-Bildern und Vorschauen, im Wochenend-Drop, in Mitteilungen und um mitda zu bewerben, zum Beispiel in sozialen Medien. Wir dürfen sie dafür kürzen, zuschneiden und im Format anpassen, ohne den Sinn zu verändern. Das Recht endet, wenn ihr einen Inhalt löscht oder den Vertrag beendet. Bereits geteilte Bilder und Links müssen wir nicht zurückholen.',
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
      'Ihr erfahrt, wie viele Gruppen welcher Größe einen Deal eingelöst haben. Namen oder andere persönliche Daten der Gäste geben wir nicht weiter.',
    ],
  },
  {
    heading: '8. Jugendschutz',
    body: [
      'Für den Jugendschutz in eurem Place und bei euren Events seid allein ihr verantwortlich, besonders für Alterskontrollen beim Ausschank (§ 9 JuSchG) und beim Einlass (§§ 4 und 5 JuSchG). Die Altersangaben in mitda beruhen auf Selbstauskunft der Gäste und ersetzen keine Kontrolle. Stellt die Altersgrenzen von Deals und Events korrekt ein. Bietet ihr Deals mit Alkohol an, könnt ihr eine alkoholfreie Variante hinterlegen, die Jüngere stattdessen sehen.',
    ],
  },
  {
    heading: '9. Ranking und eigene Inhalte',
    body: [
      'Wie wir sortieren, steht in den Nutzungsbedingungen unter „Wie wir sortieren“. Die wichtigsten Kriterien sind: Beginn, redaktionelle Hervorhebung, die Interessen und das Alter der Nutzer, ob sie dem Place folgen, ob es einen Gruppen-Deal gibt, wie beliebt ein Eintrag gerade ist und das Wetter. Partner können eine bessere Platzierung zurzeit nicht kaufen.',
      'Unsere Redaktion („mitda Redaktion“) stellt selbst Orte und Events ein und stellt den Wochenend-Drop zusammen. Diese Inhalte behandeln wir beim Sortieren wie eure, außer dass die Redaktion Einträge als Highlight auswählt.',
      'Daten: Ihr seht in der App die Zahlen zu euren eingelösten Deals. Wir nutzen zusammengefasste Nutzungszahlen, um mitda zu verbessern. Personenbezogene Daten von Gästen erhaltet ihr nicht und wir verkaufen keine Daten an Dritte.',
    ],
  },
  {
    heading: '10. Haftung und Freistellung',
    body: [
      'Wir haften nach Abschnitt 12 der Nutzungsbedingungen. Wir garantieren nicht, dass mitda euch eine bestimmte Zahl an Gästen bringt.',
      'Macht jemand Ansprüche gegen uns geltend, weil ein Inhalt von euch Rechte Dritter oder Gesetze verletzt, stellt ihr uns davon frei, einschließlich angemessener Kosten der Rechtsverteidigung, soweit ihr die Verletzung zu vertreten habt. Wir informieren euch unverzüglich und stimmen das Vorgehen mit euch ab.',
    ],
  },
  {
    heading: '11. Laufzeit und Kündigung',
    body: [
      'Der Vertrag läuft auf unbestimmte Zeit. Ihr könnt ihn jederzeit beenden, indem ihr uns schreibt. Wir können mit einer Frist von 30 Tagen kündigen und nennen euch die Gründe. Das Recht zur fristlosen Kündigung aus wichtigem Grund bleibt unberührt.',
      'Nach dem Ende entfernen wir eure Deals und Events. Den Ort selbst können wir weiter als redaktionellen Eintrag mit öffentlichen Angaben zeigen, ohne eure Bilder und Texte.',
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

export const ImprintScreen = () => <LegalPage title={t('settings.imprint')} blocks={IMPRINT} />;
export const PrivacyScreen = () => <LegalPage title={t('settings.privacy')} blocks={PRIVACY} />;
export const TermsScreen = () => <LegalPage title={t('settings.terms')} blocks={TERMS} />;
export const PartnersScreen = () => <LegalPage title={t('settings.partners')} blocks={PARTNERS} />;
