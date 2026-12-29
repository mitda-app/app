# Mail

> Every mail mitda sends, how it looks and where the logo shows. Look and voice: [BRAND.md](../design/BRAND.md#mail-2026-11-28). Code: `convex/lib/mail.ts` (`render`), sent through Resend by `convex/email.ts` `deliver`.

## The mails

| Mail | Sent by | Headline |
|---|---|---|
| Login link + code | `convex/email.ts` `send` | "Fast mitda." |
| Venue activity (live, needs a change, hidden, request) | `convex/notify.ts` `deliver` | "Geschafft." / "Fast live." / "Willkommen bei mitda." / "Neues in Mein Place." (`HEADS`; the push title is the first line) |
| A plan's result, to an account no push reaches | `convex/plans.ts` `lock` → `notify.pushToUsers` | "Steht fest." |
| The first vote on a plan, to its planner (same rule) | `convex/plans.ts` `vote` → `notify.pushToUsers` | "Die erste Stimme." |
| An event of theirs was cancelled, moved or got a new Place (one mail, changes combined as the push is) | `convex/changes.ts` `flush` → `notify.pushToUsers` | "Fällt aus." / "Neue Zeit." / "Neuer Place." |
| A round: someone asks to join, the host's yes or no | `convex/rounds.ts` `join`, `answer` → `notify.pushToUsers` | "Jemand will mit." / "Du bist dabei." / "Diesmal nicht." |
| Receipt for a mail to our contact address | `convex/inbound.ts` | "Angekommen." |
| A venue's request: receipt, welcome with the account link, "not this time" | `convex/requests.ts` `apply`, `convex/admin.ts` | "Danke. Ist angekommen." / "Willkommen bei mitda." / "Diesmal leider nicht." |
| Our message in a conversation | `convex/threads.ts` `fanOut` | "Neue Nachricht von mitda." / "Antwort von mitda." / "Nachricht von mitda." (we wrote first) |
| Report receipt (DSA Art. 16(4)) | `convex/reports.ts` `send` | "Danke. Ist angekommen." |
| Report decision (DSA Art. 16(5)): what we decided, the reason if given, how to object | `convex/reports.ts` `resolve` (text: `decisionMail` in `convex/lib/report.ts`) | "Entschieden." |
| Changed Partnerbedingungen, to every owner, the whole text under the mail (`Mail.appendix`), and again a week before ([LEGAL.md](LEGAL.md#accepting-the-terms)) | `convex/legal.ts` `tell` | "Kurz dein Okay, Lena." / "Dein Okay fehlt noch, Lena." |
| Changed Nutzungsbedingungen, to accounts that did not look within three days of the push, and again a week before ([LEGAL.md](LEGAL.md#consent-to-changed-terms)) | `convex/legal.ts` `tellAccounts` | "Kurz dein Okay, Lena." / "Dein Okay fehlt noch, Lena." |
| Waitlist opt-in | `convex/waitlist.ts` `join` | "Ein Klick noch." |
| The launch mail, once to every confirmed address, released by an admin ([SITE.md](SITE.md#waitlist)) | `convex/waitlist.ts` `launchDue` | "Es geht los." |

## Language (owner, 2026-12-07)

Every mail and push is written in the language selected for the account (`users.lang`; "System" is what the app resolved it to). An account has **one** language: the one the person last picked in Einstellungen, on any device (the pick restarts the app, and that start writes it: `saveLanguage` marks the pick, `DeviceSync` writes it, `accountLanguage` in `src/utils/account-language.ts`). A device that only shows another language (its system's, or an older pick) never changes it, so a phone in English and the web in German don't take turns. An account without a language takes the one its device shows at sign-in. German is the source and the fallback: an account without a stored language reads German. All words are in two places, each German and English: pushes in `convex/lib/notify.ts` (`COPY` for a venue's activity, `TEXT` for everything else, picked per recipient by `pushText`), mails in `convex/lib/mail.ts` (one function per mail; the frame's own lines follow `Mail.lang`) and `decisionMail` in `convex/lib/report.ts`. What a person wrote (a reason, a message, a deal's perk, a title) stays as written.

**An address without an account gets German.** That is the waitlist, a guest's report receipt and decision, a venue's request from the public form and its welcome or refusal, a mail contact in a conversation. Two exceptions, both because the person used English first: the waitlist's two mails follow the language of the page the address was typed on (`waitlist.join` `lang`), and the receipt for a mail to our contact address follows the language of that mail (`guessLang`, a count of common words; German unless English clearly leads). The sign-in mail goes in the language of the account the address belongs to; a new address has none, so German. Admin alerts stay German.

## Where push cannot reach (2026-12-07)

The web has no push, and a phone may refuse it. An account that has an address and **no registered device** gets a mail instead of the push for exactly these: an event of theirs was cancelled, moved or got a new Place; the first vote on their plan and its fixed result; a round request to them as host and the host's answer to them; a round they are in got a new meeting point, is off, or goes on without them; an invitation they answered was called off or changed (the last two since 1.136). Same text source as the push (`mail` on the entry in `TEXT`), same switch (a kind switched off in Einstellungen stops its mails too), one mail per push. Each says why it came and that it stands in for a notification, and can be [unsubscribed from](#unsubscribing). An account with a device never gets these mails. Guests have no address and hear nothing; the pages say what is true on each platform (the plans hint, the follow toast).

## The daily limit

The sender allows 100 mails a day for everything. Its day is the UTC day, and mail that comes in counts too ([its docs](https://resend.com/docs/knowledge-base/account-quotas-and-limits), read 2026-12-26). Every mail is counted per UTC day (`rateLimits` key `mailOut:<date>`: `email.out`, the sign-in mail in `email.send`, mail in in `inbound.accept`). A mail that only stands in for a push (`mailTo` `standIn`: the mails above, a venue's activity notice, the receipt for a mail to us) or that anyone can trigger from a public form (the waitlist, whose form then says to try later, and the receipts of the partner forms) is dropped once **60** went out that day (`MAIL_DAY` − `MAIL_KEPT` in `convex/lib/send.ts`), so the last 40 stay for sign-in codes and the mails someone waits for (a report's receipt and decision, our written answers, a venue's invite). Those are counted and never stopped by us. The launch mail keeps to the 60 itself and leaves 20 of them free (`LAUNCH_SPARED`): it waits for the next day and is never dropped. A dropped mail is logged without its subject, and the admins get one alert that day's share is used (`mailBudget`, `convex/lib/alerts.ts`).

## What became of a mail

Since 1.118.0 every mail has a row in `mails` (`convex/mails.ts`; states and rules in `convex/lib/mailState.ts`, tested; the whole way in `convex/mails.test.ts`): what it was for, to whom, its state, the sender's reason. **Never its subject or text** (names, sign-in codes); the one exception is the outbox below. Gone after 30 days (`retention.ts`) and with the account; "Meine Daten" lists them.

- **Every sender names its kind**: the second argument of `mailTo`. A new kind needs its line in `MAIL_KINDS` and `manage.mails.kind`.
- **The webhook** (`/resend/inbound`, the same one as for mail in) needs the events `email.delivered`, `email.delivery_delayed`, `email.bounced`, `email.complained`, `email.failed`, `email.suppressed`. Opens and clicks are not asked for: that would be tracking. A mail carries its row's id as a tag, which comes back with every event, so an event that is faster than our own note still finds its row.
- **States only move up** (`moves`): events come late, twice and out of order. A bounce can follow a delivery.
- **"Braucht dich"** (`needsLook`): not sent, failed, blocked, came back, spam. Not a bounce at an address somebody typed into a form (sign-in, waitlist, receipt): a typo of theirs, listed but quiet. "Erledigt" takes a mail off; it stays in the list.
- **Where it shows**: Mehr → Mails (`/manage/admin/mails`), one line on Heute, one push an hour at most every six hours (`mailTrouble`), under our message in a conversation, and on the person.
- **Nothing comes back** (`silent`): of the last 20 mails older than an hour, three or more were taken and none has any news. Then the webhook is missing or wrong, and the page and Heute say so.
- **Retries** carry an `Idempotency-Key` (the row's id), so a try that timed out and went through anyway is not sent twice. A used-up quota is not retried.
- **Lost on the way**: an action the backend's restart cuts off never runs again. A mail still `queued` after 15 minutes becomes `failed` ("interrupted") in the hourly check. It is not sent again by itself; an admin can.

### Mending it (1.119.0)

- **Outbox** (`mailOutbox`): every mail but the sign-in code waits here until the sender takes it, and is gone that moment (also after "Erledigt", and after 30 days). So one that failed, was dropped or got lost can be sent again.
- **"Nochmal senden"** (`mails.again`): from the outbox, else from the sender's own copy (kept there 30 days). A blocked address, and one a mail came back from, is unblocked first: the sender blocks after every hard bounce. Not for sign-in and waitlist links (run out), nor for changed terms the sender already had (a copy would not start their 30 days). The second try is a mail of its own.
- **"Adresse freigeben"** (`mails.free`) for a blocked sign-in. Somebody who reported us as spam stays blocked, except when they are waiting for a sign-in code. Both calls need an API key with **full access**; a sending-only key answers "mail key".
- **Settled by itself**: a later mail to the same address arrives, so "came back" and "blocked" from before are done (`settledByArrival`). A mail that never went out stays open, because its content is still missing.
- **Sign-in codes alarm at once** (`locksOut`): failed or blocked, one push an hour. The person sees it too: `email.codeLost` answers while the code is alive, and the page that waits for the code says what happened.
- **"Meintest du lena@gmail.com?"** (`src/utils/mail-typo.ts`, `MailTypo`) in the public forms: sign-in, the vote page, the waitlist, /claim and the lead forms. Asked once, sending again keeps what was typed.

## Unsubscribing

Owner, 2026-12-26 (before, these mails had no link). Two groups (`convex/lib/mailOff.ts`): `push`, the mails in place of a push, and `notice`, what is new at one's Place. The link in the mail opens `/mail-off`, which asks first (mail programs open links to check them); the mail program's own button posts to `/mail-off` on the backend's HTTP address (`List-Unsubscribe`, RFC 8058). The link is a keyed hash of account and group, nothing is stored per mail. The same switches are in Konto → Mitteilungen → "Per Mail" (web: Konto → Mails).

**Always sent, without a link**: sign-in, answers and messages, receipts, decisions, changed terms, and the notices that refuse or hide something or let someone in (`MUST`): businesses must be told the reasons.

## DMARC

Without it anyone can send mails as `@mitda.de`. Providers report daily who did, to `dmarc@mitda.de`, which already arrives at our sender: `inbound.accept` hands those mails to `convex/dmarcNode.ts`, which keeps numbers only (`dmarcReports`, 90 days). Zahlen → Mails shows the share that is really ours, who failed, and when the next step is due (`standing`: 14 days under the current rule, at least 20 mails, 98 % ours). Anyone can write to that address, so a report is shown and never acted on: the DNS is changed by hand. Each report counts toward the daily limit.

At `_dmarc.mitda.de` (TXT), one step at a time:

1. `v=DMARC1; p=none; rua=mailto:dmarc@mitda.de` (2026-12-26 it said `p=none` with no address, so nobody collected anything)
2. when Zahlen says so: `v=DMARC1; p=quarantine; rua=mailto:dmarc@mitda.de`
3. later the same with `p=reject`

It covers the subdomains too.

## Akquise's own sender

First mails to a Place that does not know us get reported as spam most. With `OUTREACH_FROM` set (`Felix von mitda <felix@hey.mitda.de>`), every mail in a conversation with an address from Akquise goes out from there (`threads.fanOut`), until the conversation belongs to a Place's account. Answers go to the conversation's reply address, or to hallo@ without a `REPLY_DOMAIN`. Empty: everything from the usual sender.

Setup: at the sender add the domain `hey.mitda.de` (three are free) and its DNS records, wait until it is verified, then set the variable. Set earlier, every such mail fails with 403.

## One shape

Wordmark, in friendly mails one picture, and a short headline with a full stop on the flamingo poster → one line → the facts or the steps in a box → **one** blue button → the code (sign-in only) → small print (limits, the second way, what happens next), last "Button klappt nicht? Öffne <link>" → footer: "Bist du mitda?", why this mail came, "Fragen? Antworte einfach …" (replies reach hallo@mitda.de), Impressum · Datenschutz · Nutzungsbedingungen, then the Instagram and TikTok logos (`SOCIALS` in `convex/lib/profiles.ts`; pictures in `public/mail/`). Every mail also has a plain-text part with the same words and links. The frame's lines are written in du, or in English for an English mail. A mail to a venue that has no account yet (request receipt, invite) says Sie, and then the frame's lines say Sie too (`formal: true` in `render()`; rule: [BRAND.md](../design/BRAND.md#address)).

Pieces of `Mail` (2026-12-22):

- **`facts`**: the thing's name, then label over value ("Wann", "Wo", "Grund", "Unsere Entscheidung"). For whatever someone would scan the mail for; never a sentence with dots between the facts.
- **`steps`**: what happens next, numbered. The request receipt and the welcome have them.
- **`art`**: one of `ART`, the app's illustrations, right on the poster (`public/mail/art-*.png`, made by `scripts/brand-assets.mjs`). Friendly moments only: none on a refusal, a cancellation, a decision or our own message. Never the hand (owner, 2026-12-22): it is our logo, and the wordmark on the left already shows it. Sign-in and the plan mails go without a picture.
- **The waitlist mail offers nothing but the confirmation** (and "Adresse löschen"): the line asking for a Place to send the page to is out. A second ask costs confirmations, and promotion does not belong in a mail sent before the consent.

## What each mail program shows

The look sits in tables and inline styles, so a program that drops every `<style>` still shows the whole mail. On top, where it is read:

| | Apple Mail | Gmail | Outlook (Windows) |
|---|---|---|---|
| Fonts | Unbounded, DM Sans | Arial Black, Helvetica/Arial | Arial (`[if mso]`, else it falls to Times) |
| Poster | the plum glow | flat flamingo | flat flamingo, square corners |
| Dark mode | our own colours (`DARK`) | recoloured by Gmail | recoloured by Outlook |
| Button | pill, full width on a phone | the same | a rectangle, padded by `mso-padding-alt` |

- The glow sits behind `prefers-color-scheme`, which Gmail does not know, on purpose: its dark mode recolours a flat ground together with its text, but leaves a gradient pink under text it turned light. For the same reason the wordmark's PNG carries a tile of the poster's pink (`wordmark-tile.png`; `wordmark.png` stays for mails already sent).
- **Fonts come from our own site** (`public/mail/*.woff`, Latin subsets), not from Google: opening a mail sent the reader's address there. The web server allows `/mail/` to other origins (`crossOrigin` in `scripts/lib/serve.mjs`), without which no mail program loads them.
- **The pictures and fonts are files of the web app.** A backend deployed before the web build sends mails whose new pictures are missing until the web build is out: deploy both together.
- This table is from how these programs are known to behave; only Chrome renders (light, dark, no `<style>`, 320 to 700 px) were looked at, no real inbox yet.

## The plain letter

Our answers in a conversation can go out without the poster: "Als schlichte Mail" in the desk's writing bar (`threads.adminSend` `plain`, kept on the message). System font, the text with its links spelled out and clickable, "Viele Grüße / <first name> von mitda", then a thin footer: mitda · site · hallo@mitda.de and Impressum · Datenschutz · Nutzungsbedingungen. Someone who mailed our contact address gets this by default, and so does a first mail from "Neue Mail" (`threads.adminStart`, docs/tech/ADMIN.md). Code: `plainOf` in `convex/lib/mail.ts`.

## Formatting (2026-12-21)

What we write can carry formatting, typed as marks or set with the composer's buttons (`convex/lib/marks.ts`): `**bold**`, `*italic*`, `[text](address)`, lines starting `- ` or `1. ` (a list), `# ` (a heading), `> ` (a quote). Marks do not nest.

- **Stored once, drawn three times.** `adminPost` (`convex/threads.ts`) reads the marks into the blocks a received mail already has (`messages.rich`, `lib/mailHtml.ts`) and keeps the body without them (`textOf`: a link is its words with the address after them). The conversation draws the blocks (`RichMail`, in our bubble too), the mail's HTML draws them (`richHtml` in `lib/mail.ts`, in the plain letter and the poster mail), and the mail's text part, pushes and builds that only know `body` read clean words. Text without marks is stored as before.
- **Every writer of ours gets it**: "Neue Mail", the answer bar of a conversation (typed marks; it has no buttons yet), Akquise's mail.
- **The composer** (`src/screens/manage/admin/mail-editor.tsx`, mock-up `docs/design/mockups/mail-composer.html`): `MailBody` is the bar of marks over the letter (head rows and a text that grows with every line, `Field` `bare`; on the web Ctrl/⌘+B and +I work too). The bar stays in reach: it sticks to the top of the scrolling page on the web and rides on the keyboard on iOS (`InputAccessoryView`); on Android it scrolls with the letter. In a sheet the mail step sets `Sheet` `grows`, so the iOS sheet is tall from the start: turning tall mid-word mounts the content again and the field lost its keyboard (owner, 2026-12-21). `MailPreview` shows the mail as it arrives, with the words `conversationMail` sends. The preview is drawn with the app's parts, not the mail's HTML.
- **A first mail says so**: the poster mail to an address we wrote to first is headed "Nachricht von mitda." and its footer no longer claims they wrote to us (`conversationMail` `first`).

## The logo

Researched 2026-11-28 ([caniemail SVG](https://caniemail.com/features/image-svg), [Red Sift on BIMI 2026](https://redsift.com/guides/bimi-in-2026-verified-logos-cmcs-and-the-fastest-path-to-inbox-display), [Suped](https://www.suped.com/learn/bimi/what-email-providers-support-bimi-without-a-vmc-and-what-are-key-considerations-for-bimi-impleme)):

**In the mail body.** SVG shows in Apple Mail but not in Gmail or Outlook (Windows), so the header wordmark is a PNG: `public/mail/wordmark-tile.png`, served from `SITE_URL/mail/wordmark-tile.png`, rendered by `scripts/brand-assets.mjs`. With images blocked the alt text "mitda" stands in, styled like the wordmark. Locally (`SITE_URL` = localhost) the image can't load in a real inbox; that's expected.

**Next to the sender in the inbox (BIMI).** A DNS record points inboxes at a square SVG logo. Who shows it:

| Inbox | Needs | Status for mitda |
|---|---|---|
| Yahoo, AOL, Fastmail | DMARC at enforcement + the BIMI record, no certificate (Yahoo only for senders with enough volume and reputation) | Free: do it at launch |
| Gmail | A certificate: CMC (logo, no blue check; the logo must have been in public use for 12 months) or VMC (logo + check; needs a registered trademark). Several hundred € a year | Later: CMC from ~2027-11 or VMC once "mitda" is a registered mark (PRODUCT §10) |
| Apple Mail / iCloud | VMC; or Branded Mail in Apple Business Connect, no certificate | Apple Business Connect at launch |
| Outlook | Not supported | — |

Ready: `public/bimi.svg`, the app icon as SVG Tiny PS (the profile BIMI requires), served at `SITE_URL/bimi.svg`.

To turn it on (DNS, at launch; checklist in [LAUNCH.md](../LAUNCH.md)):

1. SPF and DKIM for Resend on the sending domain (already needed for sending).
2. DMARC at enforcement (`p=quarantine` or `reject`), in the steps under [DMARC](#dmarc).
3. `default._bimi.mitda.de TXT "v=BIMI1; l=https://mitda.de/bimi.svg;"` (add `a=<certificate URL>` once there is a CMC or VMC).
4. Check with a BIMI validator, e.g. bimigroup.org.

## Feedback from the app (1.47)

Konto → "Feedback an uns" sends a plain letter to our own address (`convex/feedback.ts`): the kind as the subject, the text, then version, platform and the account's id. An account's address is the reply-to; a guest's feedback has none. Nothing is stored. It counts toward the day's mails, so it is limited to 5 a day per sender and 20 a day in all; past that the sheet names the address instead.
