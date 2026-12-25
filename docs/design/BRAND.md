# Brand — mitda

> Part of the [design system](README.md). Who mitda is, how it sounds and how it looks. Token values live in [FOUNDATIONS.md](FOUNDATIONS.md#brand-colors-hook-only-usebrand). Code: `src/constants/theme.ts`.
> Audience, customer language and campaign lines: [.agents/product-marketing.md](../../.agents/product-marketing.md).
> Status: decided by the owner on 2026-11-25. Logo: the waving hand as the i-dot, see [logo/README.md](logo/README.md) (round 8, accepted 2026-12-14).

## Name & line

- **mitda**, always lowercase, also at the start of a sentence and in the wordmark.
- Brand line: **"Bist du mitda?"** It works as the CTA ("Bist du mitda?" on the vote button) and as the share-card headline ("Freitag. Wer ist mitda?").
- Origin: *mit dabei*, which means joining in. Nobody gets left out, including people who don't drink or are on a budget.
- **Place** is the one word for a venue (owner, 2026-12-01), in German and English, for guests, venues and admins: der Place, des Places, die Places (never "Placen"). Never Ort, Venue or Location for it. "Ort" stays only where it isn't a venue: "vor Ort", "an einem Ort", a town (the Entdecken town filter, "Adresse, Haltestelle oder Ort"), a room inside a place. Where one string or screen names both the business account and its Places, the account is the **Place-Konto** (EN "Place account").

## Personality

**Bold, but friendly.** The type is loud and the colours are soft. That tension is the brand.

- **The friend who always knows what's on.** Not the party animal and not the city portal. It's the person in the group chat who has already found the plan and the deal.
- **Inviting, not pushy.** It invites people to join and never shames them for staying home.
- **Cheeky, not cringe.** Audience is Gen Z (18–30). No youth slang, no "Yo Leute 🔥", no hype in caps. Dry, short, a bit self-deprecating: *"Heute ist Chemnitz im Winterschlaf. Am Samstag nicht."*
- **Local, but not provincial.** It knows the Kneipenquiz in the Weltecho, but the brand never says "Chemnitz brand", because it has to work in other cities too.

## Words

Owner, 2026-12-07. One word per thing, one verb per action, one format per value, for guests, venues and admins, in the app, pushes and mails. Strings live in `src/i18n/` (German is the source); nothing a person reads is typed in a screen.

### Glossary

| Thing | The word | Not |
|---|---|---|
| A venue | **Place** (see [Name & line](#name--line)) | Laden, Ort, Venue, Location, Kulturort, Veranstaltungsort |
| The venue's account | **Place-Konto**; "Profil" only for the Place's facts | |
| The venue's area of the app | **Mein Place** | Dashboard |
| A person's account | **Konto** | Account, Profil |
| Signing in | **anmelden**, **Anmeldelink** | Login-Link |
| The home feed and its tab | **Entdecken** | Feed |
| A deal for a group | **Gruppen-Deal** (with the hyphen); short: Deal | Gruppendeal |
| A deal's levels | **Staffel** | Stufen ("Stufe" is a venue's trust level only) |
| Claiming a deal | sichern, then aktivieren, then eingelöst. A claimed one is a **gesicherter Deal** | Reservierung (that is a table), Deal-Code |
| What staff check at the bar | **Zeichen von heute**; "Live-Code" for its number | Zeichen des Tages, Code |
| Our editorial picks | **Tipps** (so never for onboarding hints) | Picks, Empfehlungen |
| An event that repeats | **Serie** | Reihe |
| Keeping an event or Place | **Merken**, Gemerkt | Speichern, Liste |
| Places and people you follow | **Folge ich** | Gefolgt, Folgst du |
| The people you go out with | **Crew** (your people), **Runde** (an open round), **Gruppe** (the head count at a deal) | Freunde, deine Leute |
| The phone | **Handy** | Gerät |
| A notification | **Mitteilung** | Push, Benachrichtigung, Nachricht |
| Guests can see it | **live** | online, sichtbar, veröffentlicht, öffentlich |
| Taken out of sight | **ausgeblendet** | versteckt, rausgenommen |
| Waiting for our check | **In Prüfung** | any other state word |
| A picture | **Bild**; "Foto:" only in a credit | |
| Mail | **E-Mail** for the field and the address, **Mail** in running text | Mail-Adresse |
| Public transport | **Bus & Bahn** | ÖPNV |
| Not open | "zu" in the short line, "geschlossen" in the hours table | |
| Costs nothing | **Kostenlos** | gratis, Eintritt frei |
| Without alcohol | **Alkoholfrei**; "ohne Promille" is the one witty line | ohne Alkohol |

Brand words stay English and are never translated: **Deal, Event, Crew, Drop, Place**.

### Buttons

The shared ones are keys under `common.*` in `src/i18n/de.ts`. Use the key; do not add a copy of the word to another namespace.

| Word | Key | Means |
|---|---|---|
| **Speichern** | `common.save` | Writes data |
| **Fertig** | `common.done` | Closes a flow that is finished; writes nothing |
| **Übernehmen** | `common.apply` | Takes a suggestion |
| **Löschen** | `common.delete` | Destroys it for good |
| **Entfernen** | `common.remove` | Takes it off a list; it still exists |
| **Verwerfen** | `common.discard` | Drops unsaved edits |
| **Nicht jetzt** | `common.notNow` | Declines a soft offer |
| **Abbrechen** | `common.cancel` | The way out of a confirm |
| **Schließen** | `common.close` | The close button's label |
| **Zurück** | `common.goBack` | One step back |
| **Noch mal versuchen** | `common.retry` | Retry |
| **Was geht heute?** | `common.toFeed` | The one label for the way to Entdecken |

- "Passt" on the age sheet is the one exception: it saves, and stays.
- The generic error is `common.error`, the offline line `common.offline`. One text per error code, and a notice reads the same as a push and in the activity list.
- A permission that is off: "Mitteilungen sind aus. Erlaub sie in den Einstellungen.", the same pattern for the location.

### Address

- **Guests are always du.**
- **Venues are Sie until the account exists, du from the first sign-in** (owner, 2026-12-07). Sie: the public site, the request and invite mails, including the mail frame's lines (`formal` in `convex/lib/mail.ts`). du: Mein Place, pushes, every later mail. Never ihr, and never both in one text.
- Imperatives in the short form where it can be said ("Merk dir", "Erlaub", "Meld dich", "Schalt"); "Öffne" stays.
- One register for guests and Mein Place: the contracted form ("gibt’s", "geht’s").
- Gendering: the colon for roles ("Inhaber:in", "Manager:in"); a neutral word where one exists ("alle, die abstimmen"). No pairs, no generic masculine.

### Punctuation

- A toast ends with a full stop ("Link kopiert."). So does a title that is a sentence, as the display titles do ("Noch keine Crew."). A label has none.
- No exclamation marks.
- Ranges take the closed en dash: "17:00–19:00", "Di.–Sa.", "8–12 €".
- No "Bitte": say it directly, in du. (The Sie texts of the public site's form keep it.)
- "noch mal", two words.
- Emoji only in a message the person sends (a share text), never in the interface.

### Formats

Every value is formatted by `src/utils/format.ts` (the server: `convex/lib/time.ts`, `convex/lib/euro.ts`, with the same results). No formatter is built in a screen.

| Value | Reads |
|---|---|
| A clock time | "20:00", never with "Uhr". The short hour only in the hours and live lines, and there always with "Uhr" ("Offen bis 2 Uhr", "Schließt um 23 Uhr", "Heute ab 21 Uhr") |
| Minutes, hours | "Min." and "Std." |
| A short weekday | "Sa." with the full stop |
| A short date | "5.12.", not padded |
| A price with only a minimum | "ab 6 €" |
| A deal's group size | "4+" on cards, "ab 4 Personen" in a sentence; never "Pers." |
| Numbers | In the app's language (`i18n.locale`), not the device's |

### Accessibility labels

Object + verb: "Lena entfernen", "Weltecho merken". A stepper's ends say the full phrase: "Eine Person weniger", "Eine Person mehr".

### The one exception: legal texts

No text a person reads names our tools or service providers. The legal texts (`/legal/*`) are the exception: a privacy policy has to name its processors ([LEGAL.md](../tech/LEGAL.md)).

## Colour

Three brand colours with **fixed roles**, plus an ink colour. Hex values come from the owner's reference.

| Colour | Hex | Role | Never |
|---|---|---|---|
| **Flamingo Pink** | `#FAC7E1` | **Brand surface.** Large, soft areas: web voting page, Wochenend-Drop hero, share cards, deal box, stickers. | Text colour; small accents (it's too light) |
| **Plum Pink** | `#A5467C` | **Depth + deals.** Gradients (flamingo → plum), image fallbacks, **the deal burst**. | Body text on flamingo (3.8:1) |
| **Electric Blue** | `#004AFD` | **Action, and only action.** The primary button and links. | Decoration; large areas; selected states (those are ink, see rule 7) |
| **Ink** | `#2A0A1E` | Text on flamingo, dark brand surfaces (dark share card, dark web page). | App screen background (it stays native) |

Rules:

1. **Blue = do something, plum = deal, flamingo = brand surface, ink = picked.** Don't swap roles. Users learn that the blue thing is the action and the plum burst is the deal.
2. **Never put blue and plum directly on each other** (text, outline, background). They're equally bright (1.1:1) and flicker. Separate shapes next to each other are fine.
3. **Text on flamingo is always ink** (12.3:1). Blue buttons on flamingo work (button vs. surface 4.2:1, white text on blue 6.2:1).
4. **The canvas is tinted, the chrome stays native** (owner, 2026-11-27). On iOS and web the screen backgrounds, cards and skeletons carry a **very subtle** brand tint: warm off-whites with ink text in light, plum-blacks with a warm white in dark. You notice it next to a white app, not on its own. Android keeps Material You. Bars and sheets stay native (Liquid Glass, Material 3). Saturated pink still appears only in content: heroes, the deal box, stickers, brand art. **Max 2 brand-filled controls per screen** still applies. **No decorative background shapes** (spheres, blobs) behind titles or content: the owner finds them cheap.
5. **On brand surfaces it can go big** (web, share cards, social, posters): full-bleed flamingo with a flamingo → plum gradient toward a corner, blue as the only action.
6. Blue is close to iOS system blue. Brand recognition must therefore come from **Unbounded + pink + the tinted canvas**, never from blue alone.
7. **Picked is ink, not blue** (owner, 2026-11-27). A selected chip, the filter disc, a check, a saved bookmark, the tab bar's selected icon: ink on light, flamingo on dark (`selected` / `onSelected`). Blue is left for the one thing you can do next.

### Category colours (owner, 2026-11-27)

Six colour families for the twelve categories, so the feed and the map are colourful through content and not everything is pink. Tokens: `categoryColors`, `categoryFamily`, `categoryColor()` in `theme.ts`.

| Family | Soft / strong | Categories |
|---|---|---|
| Pink | `#FAC7E1` / `#A5467C` | Party, Club (and anything without a known category) |
| Blue | `#C9D8FF` / `#004AFD` | Musik |
| Violet | `#DDD0FF` / `#6B3FE0` | Kultur |
| Yellow | `#FFE9A3` / `#D99A00` | Quiz, Spiele, Aktivität |
| Green | `#C6F0D6` / `#1F8F5F` | Sport, Markt, Biergarten |
| Orange | `#FFD3B8` / `#E8591C` | Bar, Café |

- **Soft** is an area with ink text on it (brand art ground, a picked category chip, an interest sticker). **Strong** is a shape or a map pin, never text and never under text.
- Where: brand art, category chips (search, filter), interest stickers (setup, Konto), map pins.
- Colour is never the only signal: the category mark or its label is always there.
- A deal on the map is no longer a colour (plum is the pink family): iOS shows the deal glyph in the pin, Android and web a larger pin.

## Type

| Font | Where | Why |
|---|---|---|
| **Unbounded ExtraBold** (OFL, Google Fonts) | Display titles only: hero titles, deal headline, Drop title, share-card headline, wordmark (for now) | Wide, chunky, bold. Carries the brand in a single glance. |
| **System font** (SF Pro / Roboto) | Everything functional in the app: body, buttons, lists, navigation | Native, legible, scales with text size (design rule 1 + 6). |
| **DM Sans** (OFL, Google Fonts) | Body text on brand surfaces outside native screens: web voting page, share cards, social, print | Geometric like Unbounded, but narrow and quiet. Doesn't compete with it. Install it when the first of these surfaces is built. |

- Unbounded is **very wide**. Use it for short lines (≤ 3–4 words per line). Long names wrap early, so check real German titles ("Kneipenquiz im Weltecho") at large text sizes.
- No second loud font (no Space Grotesk, no serif). Unbounded does the shouting alone.

## Reference look: web voting page

The look the owner chose (2026-11-25), also for Wochenend-Drop heroes and share cards. Mock: [brand/web-vote-mock.html](brand/web-vote-mock.html).

- Flamingo background, a soft radial gradient into plum toward a bottom corner.
- Small `mitda` wordmark top left in Unbounded, ink.
- Huge Unbounded headline in ink, max 2 lines: **"Freitag. Wer ist mitda?"**
- One sentence of DM Sans body: *"Lena hat 3 Pläne vorgeschlagen. Stimm ab, ganz ohne Konto."*
- **One** blue pill button: **"Abstimmen ›"**.
- No spheres or other decorative shapes (rule 4): the gradient and the type carry the page. Windows from `WideBreakpoint` (1000 px) lay it out in two columns.

The public site ([SITE.md](../tech/SITE.md)) uses this look for its hero and closing band, with two changes from later owner decisions: no spheres (rule 4), and the soft glow (`gradientSoft`) because text stands everywhere on it. Its headline is the "Doch." motif: the objection small, the answer as big as the window allows. Since 2026-11-28 the poster follows the clock in Chemnitz: flamingo by day, flamingo with a deeper pink glow at dusk (from 17:00) and the dark poster at night (from 21:00), so the page looks like the evening it promises ([SITE.md](../tech/SITE.md#poster-by-the-clock)).

Inspiration: a fintech landing page with the same three colours (flamingo surface, plum depth, electric-blue CTA, 3D objects). We take the colour roles and the calm, large surfaces. Unbounded makes it bold.

## The brand in the app (2026-11-26)

- **One title for every tab:** no bar, an Unbounded line at the top ("Heute Abend.", "Karte.", "Deine Pläne.").
- **Entdecken is a front page, Pläne is your evening** (owner, 2026-11-26): one lead, rails with a reason, then the whole evening by time; Pläne leads with what is next.
- **Cards are pictures first:** photo or brand art on top with the kind pill (Event / Place), then the title, then the time in Unbounded; a deal is a plum hem across the card's foot with "4+" in Unbounded and the perk (owner, 2026-12-01).
- **Brand art:** entries without a photo get two circles and a category mark in their [category colours](#category-colours-owner-2026-11-27). Events are light (the soft colour as ground), places are ink with the same colour as the circle.
- **Deals are plum** everywhere as text (`dealText`), never blue.
- **The hand** is the recurring sign: the Pläne tab icon, friendly empty states, the share sheet ("Dein Plan steht."), the vote page wordmark, and it waves in the toast when you follow a place (`toast.show(text, { hand: true })`), while the Follow bell rings once (`Button wiggle`). Never in errors.
- **Detail pages without a photo:** the category mark in the brand-art band pops once on arrival (`Media popMark`, the `Pop` art token; still under Reduce Motion).
- **Illustrations** (owner, 2026-11-27): glossy CC0 objects from [Kitbitz](https://kitbitz.art) in `assets/images/illustrations/`, shown by `Message` at `iconSize.illustration`. **Always big and alone**, the centre of a state; never in place of a small icon (icons are small and support the text). A message that is the whole screen uses `ScreenMessage`, centred, so the art never sits under the status bar or the floating buttons. Every illustration gets the same visual area whatever its shape (files are cropped to their visible pixels), with a little extra room above the title. The feed's empty state is centred in the space below the day bar. **No flamingos**, and not everything pink: mix in other colours (the blue clock, the green bottle, the purple bus stop). Each one plays off its copy: sleepy bed = "nothing more tonight" (feed tonight, Surprise me), bus stop = "nothing listed for that day yet" (feed), grinning blob = "nothing on yet" (Pläne), kitten night light = "nothing matches" (feed filters, search), lips sofa = crew (empty, guest), heart stool = empty list, blue clock = the Drop is not out yet (Thursday 5 pm), message in a bottle = "report sent" and "we'll let you know" (Folge ich, guest and empty), desert cacti = a place taking a break (no events in the next two weeks). Yellow shovel in sand = a city we're not in yet (place search, "Da buddeln wir noch"). Round table = "Der Tisch ist gedeckt" (Mein Place recap before the first group). Treasure map, the X marks the spot = the Partnerbedingungen are accepted, nothing to do (its page in Mein Place; the grey plate taken out of the SVG). Friendly states only, never errors, at most one per screen. **Our own drawing, one:** Chemnitz at the foot of Einstellungen (1.46, `docs/design/art/chemnitz-skyline.svg`, rendered by `scripts/brand-assets.mjs`): the Roter Turm, the Nischel, the church, the chimney in the category colours and the big hotel, flat and rounded like the hand, flamingo behind and plum in front (dark: the dark accent container behind). Pick objects with a plain transparent background; skip anything that looks like a trademark (the Barbie "B" pool float, the traffic cone that reads as VLC).

### The blob (owner, 2026-12-10)

Our one character: the blue glossy blob with a face, two hands and two shine bubbles. Drawn in views (`src/components/blob.tsx`, values in `blob` in the theme), so he runs on iOS, Android and web with no runtime and updates over the air. `docs/design/art/blob/` is the Rive sketch the motion was worked out in (`rive` CLI, `scene.rml`); it does not ship, the free plan stamps published files. Since 2026-12-17 the sketch is ahead of the views: on top of the idle it has four moods (`mood` on its view model: 0 calm, 1 happy with blushing cheeks, 2 sad, 3 asleep with z's and a snore bubble), seven reactions fired by triggers (`hello`, `cheer`, `giggle`, `shrug`, `gasp`, `nod`, `shake`) and a tap on his body (a giggle; asleep, he stirs and sinks back). The teal and the pink friend are two more skins of the same rig (`friend`: 0 blue, 1 teal, 2 pink): their colours, eyes and mouth, no hands, every mood and reaction shared. Two of them high-five: `clapL` and `clapR` raise a hand to that side (the two without hands get one for the moment), and the `Duo` artboard stands two friends a hand apart and its `clap` fires both, with a spark where the hands meet (`left/…` and `right/…` are each friend's own values; `--artboard=Duo` to see it). Look at it with `rive docs/design/art/blob` (add `--data=mood=2` to start in a mood). Not in the app: that needs a Rive runtime in the native builds and on the web, and a signed `.riv` from a plan without the splash screen.

- **He arrives, he is never just there:** once on screen he falls in from above or hops up from below, lands on his shadow with a squash, and waves (asleep: yawns and nods off). He always stands on something: a soft floor shadow under him, and on a picture he stands on its lower edge (`blobFoot`), without the glow, which reads as a smudge on a photo.
- **Never still while on screen:** he breathes, floats and drifts on loops of unrelated length, and blinks, glances and waves at random. Asleep he snores: the mouth opens with each breath out, a bubble at its corner swells and every third breath pops (he twitches), z's rise off his head, and now and then he stirs and smacks his lips. Still with Reduce Motion (no entrance, the z's and a small bubble stand still), off screen and off focus.
- **Reacts, then goes back:** every act ends at rest, so he falls back into the idle without a seam. A tap gives a giggle or a wave (select haptic); asleep, a tap startles him awake (the bubble bursts, he jumps, looks around, waves) and after a while he dozes off again.
- **Three friends, one rig (1.66.0):** `friend` picks blue (the one with hands), teal (calm: round eyes, a small smile) or pink (cheeky: slanted eyes, a wide grin); values in `blob.friend`. The two without hands bring one out for a high-five (`clapL`, `clapR`) and tuck it away again.
- **Where (owner, 2026-12-17, 1.66.0):** in every `Message` that shows one of the friends, in place of the still picture: `calm-blob` is the teal one in his idle, `cheering-blob` the blue one, who cheers once, `cheeky-blob` the pink one, who shrugs once. And as a pair (`BlobDuo`, blue and teal, centred) that high-fives once and then idles: over "Lena ist mitda." at the end of setup, and on the site once the waitlist mail is sent. All of it in views; Rive stays a sketch, because a published file carries its splash screen.
- **Before that:** nowhere (owner, 2026-12-10: "for now, remove him again"). Tried: asleep in the empty states, on the "Wie war's?" cards and then in the middle of the screen after an answer, on "Als Nächstes", on the web vote page and in the "Bin daheim" toast.
- Friendly moments only, like the illustrations: never on an error, at most one per screen, decorative (hidden from screen readers; the text says it).

## Mail (2026-11-28)

Every mail is the login mail's shape (`render()` in `convex/lib/mail.ts`, details in [MAIL.md](../tech/MAIL.md)): the wordmark (a PNG, Gmail drops SVG) and a short Unbounded headline with a full stop on the flamingo poster with the plum corner, with one illustration beside the wordmark in friendly mails (never the hand, which would be the logo twice; never on a refusal, a cancellation or a decision); one line in ink; the facts (label over value) or the next steps (numbered) in a tinted box; **one** blue pill; small print in a muted ink (limits, the second way, what happens next, last "Button klappt nicht? Öffne <link>"); then a quiet footer: "Bist du mitda?", why the mail came, "Fragen? Antworte einfach …" and Impressum · Datenschutz · Nutzungsbedingungen. A mail that says Sie (to a venue without an account, see [Address](#address)) gets these frame lines in Sie as well. Fonts fall back to Arial Black / Helvetica where clients don't load them. In dark mode the card and canvas turn to the app's dark colours and the poster stays flamingo.

## Full-screen brand moments (2026-11-26)

Owner decision: **sign-in (`/welcome`) and setup (`/setup`) are the one exception to rule 4** ("pink stays in the content"). They have no chrome and are seen once, so they're a full-bleed poster: flamingo with the plum corner, ink text (dark mode: ink with a plum glow, flamingo text). Tokens: `usePoster()` in `theme.ts`, component `src/components/poster.tsx`.

- Headline in `type.poster` (Unbounded, big): "Bist du mitda?", "Lena ist mitda.". A question to answer ("Worauf hast du Bock?") is a size smaller (`displayMedium`): the two statements are the brand, and the stickers need the room.
- **The ink base** (owner, 2026-12-17, mock-up `mockups/setup-rework.html`): the action of a full-screen poster sits on a band at the thumb (`PosterBase`, `usePoster().base`: ink under flamingo, a step darker under the ink poster), never on the pink itself. Blue is on ink, text there is flamingo (`OnSoft` `'ink'`), the Apple and Google buttons wear their dark colours in their usual order, and the base rides on the keyboard. One filled button per base.
- **Paper on the poster** (owner, 2026-12-21, mock-ups `mockups/setup-rework-2.html`, `setup-rework-3.html`): what is there to be read or pressed is opaque paper with a lift (`usePoster().paper`, `shadow.sticker`), slightly crooked, the brightest thing on the poster. Before, the picks and the reasons were the palest things on it. Interest stickers, the name sticker, the three things on sign-in and the Drop's sample are all this paper.
- **Sign-in says what Konto's stage says:** "Mit Konto geht mehr. Kostenlos." and the same three reasons, here as three things on paper (`Things` in `screens/welcome`): the plan with three people's pictures, the bell, the deal in the deal's plum; then the mail way as one sentence (`MailWay`). No friend on this screen (owner: "the blob is too much"); the two at the end are the only ones in the flow. Opened by a tap on the web, the thing that was tapped stands above the buttons instead and the reasons step aside.
- **The name is written onto your own sticker** (`NameStep`; of four ideas the owner took this one): the interest sticker's paper, bigger, with the person's picture in the disc. Empty it lies crooked; with a name it stands straight with its edge. The picture is picked from the name, so it comes once typing rests (`nameRest`). The question stays the headline; "… ist mitda." is kept for the ending.
- **Interests have one button and one line that says why** ("Danach sortiert sich dein Entdecken."). The stickers lie two to a row, the rows nudged left and right. "Mich holt alles raus" is the first choice while nothing is picked; a pick turns the same button into the way on. Rejected (owner, 2026-12-21): a straight grid of tiles. Rejected (owner, 2026-12-17): a row in the base showing tonight's match for each pick ("maybe today isn't something on", and a second thing to read beside the one action).
- **The ending has one place to look at a time** (owner, 2026-12-21: with the base rising below and the notification landing on top "there is too much going on at the same time"): the two friends stand still, "Lena ist mitda." stamps in, the person's own stickers land under it; then the base slides in, holding the Drop's sample above its question. The friends move only as the answer to a press: either button sends the base away, they high-five (`BlobDuo` `hold`), and the app opens.
- **Apple and Google buttons keep their owners' colours and wording** (`providerButton`); Apple's mark is one colour; Google's G is the standard four-colour G on every platform; both marks sit at the button's leading edge, the label centred. Apple first on iOS (App Store 4.8), none on Android. Email is a plain text link (accent on a page, the poster's text colour on a poster), between the buttons and the legal note, that opens its own view.
- The hand waves (`src/components/waving-hand.tsx`); interests are crooked paper stickers that bob gently, each with a disc in its category colour that carries the mark in ink; a picked one pops ~6 % bigger, straightens up and fills with its category colour (soft fill, ink text, an ink edge so it holds on flamingo), and its disc turns ink with a check (scales stay below 1, so text is never scaled up and blurred). "Mich holt alles raus" picks them all in a random order on an uneven beat.
- The account tab opens with **the stage** (owner, 2026-12-13, mock-up `mockups/konto-head-2.html`; on the plain canvas the head "looks like a normal settings element" and went under for guests): the poster surface as a band from the screen's top to rounded bottom corners, in the tab title's place (`Stage` in `screens/account`). Signed in: the hand, "Lena ist mitda.", since when, and the interest stickers in one line (a slow marquee when they don't fit). Signed out (mock-up `mockups/konto-head-5.html`, "B after", after an independent critique on conversion and perception): "Bist du mitda?" with one line under it ("Mit Konto geht mehr. Kostenlos.", or "Lena ist schon mitda." with her picture for a guest who opened Lena's crew link), three reasons as light lines with an icon (plans first, deals last; lighter than the rows and the buttons, so they do not read as something to press), the sign-in buttons, and the mail way in as one centred sentence that is one tap target ("oder mit E-Mail, ohne Passwort"). Everything below the stage is native grouped rows.
- **Event and place pages wear their category** (owner, 2026-11-27): the title block (eyebrow, title, deciding line) sits on the category's soft colour with ink text, the picture fades into it, and it ends with rounded corners before "Demnächst hier" / the deal. Not a poster: no gradient corner, no display-size type beyond the title.
- **The hero of Pläne** (`NextCard`) is no poster any more (owner, 2026-12-10, Pläne rework A: the flamingo panel with three equal buttons read as cheap): the picture carries the place, the title and the time, white on the ink fade it shares with "Wie war's?" (`Night`), and the card under it is the plain card surface with one row of actions. No card inside a tab is a poster now, and the only poster surface in a tab is Konto's stage; none becomes one without asking.
- The **nudge** after a vote, a deal or a saved plan stays a native sheet with brand content inside, not a poster.
- After setup the app speaks first-name: "Heute Abend, Lena.", "Lena ist mitda." on the account tab.

## For others

What the press and partner Places are told, on `/press` (owner, 2026-12-25; [SITE.md](../tech/SITE.md#press)). Change it here and there together.

- **Logo:** the version that fits the ground; ink on light, flamingo on dark, black or white (the hand in the same colour) for one-colour print and on foreign colours. On a photo only on a calm spot.
- **Room:** the hand's height on every side (10.4 % of the wordmark's width).
- **Smallest:** wordmark 72 px / 20 mm wide, below that the hand alone, down to 20 px / 6 mm. The px were looked at on screen, the mm never printed.
- **Name:** lowercase, one word, no genitive s ("die Karte von mitda").
- **Without asking:** coverage; partner Places on menu, website and in stories, and "Bist du mitda?" on their board. **Not without asking:** advertising, anything sold, anything that looks like a partnership.
- No ® and no word of a protected trademark until the search is done.

## Open

- Logo: accepted for now, may still be refined ([logo/README.md](logo/README.md)). App icon, splash, favicon and in-app marks are rendered from `final/` by `scripts/brand-assets.mjs`; rerun it after a logo change.
- Trademark search for "mitda" (PRODUCT §10).
- Colour-blindness check of plum burst vs. blue button.
