# Outreach: winning Places before launch

Owner, 2026-12-21. mitda has no users yet and launches around February or March 2027 (the day gets announced). Before that the city has to be full and the first partners signed. This is the tool for it: one page per Place, where its people see their listing, answer the picture release and ask for their account, and a list in the admin that says who is next.

Mock-ups: `docs/design/mockups/outreach.html` (round 1), `outreach-2.html` (round 2, the one built). Product: [PRODUCT.md](../PRODUCT.md) §8, §10.2, P5. Legal texts: [LEGAL.md](LEGAL.md#bildfreigabe-for-venues-that-are-not-partners).

## Owner decisions (2026-12-21)

- **Both waves at once:** anchors in person (student clubs, a few bars, a club), everyone else in writing.
- **Pictures from sources stay on in the app** until a Place says no. The page shows the Place's pictures only after its yes.
- **"Lieber nicht" switches that Place's pictures off**, at once.
- **Routes are English:** `/claim/<code>`.
- **The page nudges to register**, explains what mitda is and why to register, and its texts follow behaviour principles (endowment, a small ask first, endowed progress, an open gap, a free choice, true scarcity, one thing per view, a good ending; table in `outreach-2.html` §4).
- **Launch line:** "voraussichtlich im Februar oder März 2027", never a day.

## What the legal check changed (2026-12-21)

The owner asked for a check before building and said to replace what does not hold. Not a lawyer's opinion; the open points for the lawyer are in [LEGAL.md](LEGAL.md#open-items).

| Found | Why | Now |
|---|---|---|
| The written wave went out as Instagram messages, mails and contact forms | Unasked electronic messages to a business are advertising without consent (§ 7 Abs. 2 Nr. 2 UWG). Courts read "advertising" widely: a request that serves our own product counts, and our page ends in "register". Direct messages and contact forms count as electronic mail. | Three ways at first (`CHANNELS` in `convex/lib/outreach.ts`): **visit** (QR code), **post** (a card by post or into the letterbox; paper needs no consent), **reply** (they wrote to us first). Mail came back the same day on the owner's word, see "Mail from Akquise" below. |
| The follow-up text said "bisher mit dem Bild von eurer Website" | A written admission that we show a picture without a licence | Gone. The second try is another card or a visit, with a new event as the reason. |
| The page asked "may we" while the app already shows pictures | A yes given under a wrong impression is weak, and it would not cover what was shown before | The release says so and covers it: "Die Freigabe gilt auch für Bilder, die wir bisher mit Quellenangabe zeigen." In the note above the button and in the full text. |
| Nobody confirmed they may decide for the Place | A yes from someone without authority binds nobody | The note above the button and the full text have it: "dass Sie für {Place} entscheiden dürfen". |
| The short Bildfreigabe named fewer uses than we make | German law grants only the uses a contract names (§ 31 Abs. 5 UrhG) | The full text names them one by one, as the partner terms do (previews of shared links, widgets, notifications, press, print). |
| "Schon geteilte Posts bleiben" stood only in the long text | A limit on taking it back that nobody expects must be seen (§ 305c BGB) | In the third point of the summary. |
| The photographer field was dropped in round 2 | A photographer's right to be named (§ 13 UrhG) | Back, optional. |
| No privacy link on a page that takes a name | Art. 13 GDPR | "Datenschutz" by the button; the privacy text has a section on this page. |
| A link code of five characters would be guessable | The code alone lets its holder answer for the Place | Ten characters (`CODE_LENGTH`), every answer rate-limited. |
| A wording change would leave old yeses unclear | Which text did they agree to? | `RELEASE_VERSION`: stored with every yes; a page showing an older text is refused. |

**Still a risk, and the owner's call:** pictures from sources show before any yes. A credit is not a licence; the page, the release and the instant switch-off on a no lower the risk, they do not remove it. Only a lawyer's OK or switching them off does.

## Mail from Akquise (owner, 2026-12-21, after the check above)

The owner asked for a mail option in the sheet, knowing the line it used to show ("Mails und Direktnachrichten ohne Anlass sind nicht erlaubt"). So there is a fourth way, **mail** (`CHANNELS`), and the risk is his call per Place: a mail is safe where they wrote first or agreed, and can draw a warning letter as advertising where it comes unasked (§ 7 Abs. 2 Nr. 2 UWG). The sheet says this under the ways and under the mail. Direct messages and contact forms stay out.

- **The sheet's step 2 for mail:** address, subject and the suggested text (the card's words with the page's full address), all to rewrite, with the marks' buttons and the preview ([MAIL.md](MAIL.md#formatting-2026-12-21)). "Senden" sends it and marks the Place as asked (`outreach.mail`, which runs `threads.ts` `startMail`: the same as "Neue Mail", same limits).
- **The link:** the Place's case keeps the address (`outreach.email`, also typed in the cell "Mail-Adresse"). The conversation with that address is the Place's mail: the pane shows its last message under "Mail" (with "Neu" while unanswered) and opens it; the conversation shows "Akquise: {Place}" and leads back. An existing mail conversation is linked by entering its address in the cell.
- An answer by mail changes no stage: a yes to the pictures is still given on the page or entered by hand.

## The page: `mitda.de/claim/<code>`

`src/app/claim/[code].tsx`, `src/screens/site/claim.tsx`, strings `src/i18n/claim.ts`. noindex. Built in the frame of the lead flow ([SITE.md](SITE.md#the-lead-flow-for-places--for-placesstart)): poster band, one column of `pillWidth`, the same `CARD`, `Line` and `Pill`. Venues are "Sie".

One way in three steps, and the card "So geht es weiter" shows them with the first already done:

1. **Opened.** "{Place} steht schon in mitda." with one sentence on what mitda is, the listing as guests see it (name, kind, address, the next two events) with quiet tiles in place of pictures, then the question "Dürfen wir Ihre Bilder dazu zeigen?": three points, the name, optional photographer, the note, "Ja, passt", and "Lieber nicht" as an underlined link.
2. **After the yes.** The same card, now with pictures (they fade in). "Das fehlt Gästen noch" (`gaps`), then "Das ist Ihr Eintrag. Übernehmen Sie ihn.": one address field and "Zugang anfordern" (`requests.start` with the `placeId`, the lead flow's own mutation, mail and limits). Under it: "Kostenlos. Ihre Freigabe ist gespeichert, auch wenn Sie hier aufhören."
3. **Asked for.** The lead flow's ending ("Angekommen."), every step checked, optional phone (`requests.more`, with the signer's name sent along).

Under every step: "Was ist mitda?" (one sentence, the launch line), "Mit Ihrem Zugang" (three reasons, each starting with "Sie"), and one closing card on ink (the only dark surface): "Zurzeit kostet das nichts.", the founding-partner sentence and the founders' signature. No tag on it (owner, 2026-12-21).

**Three levels of type and no more** (owner, 2026-12-21: "no real reading flow and hierarchy"): the step's headline (`siteType.pitch`), a section's headline in the display face (`Head`, `displaySmall`), then running text; the one paragraph under the step's headline is the lead (`siteType.lead`). A `Section` is one headline with what belongs to it and stands further from the next than anything inside it. The photographer's field opens from the link "Fotograf nennen". All claims are ones /for-places already makes.

**"Lieber nicht":** "Alles klar." What happens now (events stay with name, time, place and link; pictures go), then the way out that fits the reason: "Oder Sie wählen die Bilder selbst aus." with the same address field. "Doch freigeben" leads back. No guilt, no second ask for the release.

**Opened again later:** the state it is in. After a yes: step 2 with "Freigegeben am … von …" and the underlined "Freigabe zurücknehmen". A Place that has its own account meanwhile: "… wird schon gepflegt" and the mail link, nothing to answer.

**Dead code:** the site's dead-link state.

### The words (German, as built)

The release's text is `claim.terms` (version 1, `RELEASE_VERSION`); the copy in [LEGAL.md](LEGAL.md#bildfreigabe-for-venues-that-are-not-partners) is the reference. **Changing a word of the summary, the note or the full text means bumping `RELEASE_VERSION`.**

- Summary: "Was Sie selbst öffentlich zeigen" / "Bilder, Videos und Texte von Website, Social Media und Event-Seiten" · "Nur, um auf Sie hinzuweisen" / "In der App, auf mitda.de, in Social Media und Werbung für mitda" · "Kostenlos, und Sie können es zurücknehmen" / "Dann sind Ihre Bilder in drei Werktagen raus. Schon geteilte Posts bleiben."
- Note above the button: "Mit Ihrem Ja bestätigen Sie, dass Sie für {Place} entscheiden und uns diese Bilder überlassen dürfen, auch Fotos, die andere für Sie gemacht haben, und dass abgebildete Personen einverstanden sind. Die Freigabe gilt auch für Bilder, die wir bisher mit Quellenangabe zeigen."

## The admin: Akquise

Mehr → "Was reinkommt" → Akquise (`/manage/admin/outreach`). List and pane like Drops. `src/screens/manage/admin/outreach*.tsx`, strings `src/i18n/manage/outreach.ts`.

- **List:** title, "{yes} von {all} haben Ja gesagt · {account} mit Konto", a progress bar, chips with counts (Offen, Angefragt, Ja, Konto, Nein). No chip picked: "Heute dran", the five from `todayPicks` (a yes without an account, then who is due after five silent days, then untouched Places: anchors, then by events). A row: picture, name, what happened last, one badge.
- **Pane:** head (name, kind, address, stage), "Wo es steht" as cells, the link (copy) and the QR code, our notes, the log. One blue button, named by the stage: "Ansprechen", "Nachfassen", "Zum Konto einladen". "···": "Ja eintragen" and "Nein eintragen" (an answer that came by letter or in a talk, with a note where the proof lies), "Als Anker merken".
- **The one sheet:** step 1 the way (four picture rows), step 2 what to say or write, with the page's address. "visit" shows the QR code and the answer arrives live under it; "post" shows the card's text to copy; "reply" the answer to copy; "mail" is written and sent in the sheet (above). Finishing step 2 marks the Place as asked.

The texts name a real coming event of the Place when there is one. They ask for nothing but a look.

## Backend

`convex/outreach.ts`, pure parts and tests in `convex/lib/outreach.ts`. Table `outreach` ([DATA_MODEL.md](DATA_MODEL.md)), one row per Place, made by `ensure` when an admin first opens it.

| Function | Who | What |
|---|---|---|
| `page({ code, now })` | public | the listing, next events, gaps, the answer; pictures only after a yes; `taken` when the Place has an account |
| `opened({ code })` | public | stamps the first opening (not for signed-in callers) |
| `answer({ code, yes, version, name?, photographer?, reason? })` | public | the release; 10 an hour per caller; `'stale text'` on an old version; `'already claimed'` when the Place has an account |
| `ensure({ placeId })` | admin | makes the row and its code |
| `list({ citySlug, now })` | admin | every published Place with its stage, `today`, `counts` |
| `dueCount({ citySlug, now })` | admin | how many Places are due for a second try: the sidebar's number |
| `detail({ placeId })` | admin | code, release details, notes, log |
| `asked({ placeId, channel })` | admin | we approached them |
| `mail({ placeId, email, subject, body, plain? })` | admin | sends the mail, keeps the address, marks the Place as asked |
| `record({ placeId, yes, signer?, note })` | admin | an answer from outside the page |
| `keep({ placeId, person?, note?, anchor?, email? })` | admin | our notes and the address its mails come from |

**Pictures off:** a no (or a yes taken back) sets `places.picturesOff`. `imageFor` (`convex/lib/images.ts`) then shows nothing of the Place's own, on the Place and on its events: neither a picture from a source nor one we set, only a free stock photo or the brand fallback. Approving the Place's claim clears the flag (`admin.approveRequest`): from then on its own people choose.

## Limits

- An event without a `placeId` that takes place there keeps its picture after a no; the admin sees the no in the list and takes it out by hand.
- Share pictures and link previews made before a no live on in caches and in chats for a while. The page promises three working days for that reason, although the app is clean at once.
- A no does not reach the admin as a notification; it shows in the list (chip "Nein") and in the log.
- The card for the post is text to copy plus the QR code on screen; there is no print layout yet.
- The list reads the city's events of the next 30 days (at most 3000) on each load: fine for one city.
