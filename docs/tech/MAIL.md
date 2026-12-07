# Mail

> Every mail mitda sends, how it looks and where the logo shows. Look and voice: [BRAND.md](../design/BRAND.md#mail-2026-11-28). Code: `convex/lib/mail.ts` (`render`), sent through Resend by `convex/email.ts` `deliver`.

## The mails

| Mail | Sent by | Headline |
|---|---|---|
| Login link + code | `convex/email.ts` `send` | "Fast mitda." |
| Venue activity (live, needs a change, hidden, request) | `convex/notify.ts` `deliver` | the push title |
| A plan's result (web voters, who have no push) | `convex/plans.ts` `lock` → `notify.pushToUsers` | "Steht fest." |
| Report receipt (DSA Art. 16(4)) | `convex/reports.ts` `send` | "Danke. Ist angekommen." |
| Report decision (DSA Art. 16(5)): what we decided, the reason if given, how to object | `convex/reports.ts` `resolve` (text: `decisionMail` in `convex/lib/report.ts`) | "Entschieden." |
| Waitlist opt-in | `convex/waitlist.ts` `join` | "Ein Klick noch." |

## One shape

Wordmark and a short headline with a full stop on the flamingo poster → one line → **one** blue button with "Button klappt nicht? Öffne <link>" under it → small print (limits, the second way, what happens next) → footer: "Bist du mitda?", why this mail came, "Fragen? Antworte einfach …" (replies reach hallo@mitda.de), Impressum · Datenschutz · Nutzungsbedingungen. Every mail also has a plain-text part with the same words and links. The frame's lines are written in du. A mail to a venue that has no account yet (request receipt, invite) says Sie, and then the frame's lines say Sie too (`formal: true` in `render()`; rule: [BRAND.md](../design/BRAND.md#address)).

## The plain letter

Our answers in a conversation can go out without the poster: "Als schlichte Mail" in the desk's writing bar (`threads.adminSend` `plain`, kept on the message). System font, the text with its links spelled out and clickable, "Viele Grüße / <first name> von mitda", then a thin footer: mitda · site · hallo@mitda.de and Impressum · Datenschutz · Nutzungsbedingungen. Someone who mailed our contact address gets this by default, and so does a first mail from "Neue Mail" (`threads.adminStart`, docs/tech/ADMIN.md). Code: `plainOf` in `convex/lib/mail.ts`.

## The logo

Researched 2026-11-28 ([caniemail SVG](https://caniemail.com/features/image-svg), [Red Sift on BIMI 2026](https://redsift.com/guides/bimi-in-2026-verified-logos-cmcs-and-the-fastest-path-to-inbox-display), [Suped](https://www.suped.com/learn/bimi/what-email-providers-support-bimi-without-a-vmc-and-what-are-key-considerations-for-bimi-impleme)):

**In the mail body.** SVG shows in Apple Mail but not in Gmail or Outlook (Windows), so the header wordmark is a PNG: `public/mail/wordmark.png`, served from `SITE_URL/mail/wordmark.png`, rendered by `scripts/brand-assets.mjs`. With images blocked the alt text "mitda" stands in, styled like the wordmark. Locally (`SITE_URL` = localhost) the image can't load in a real inbox; that's expected.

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
2. DMARC at enforcement: `_dmarc.mitda.de TXT "v=DMARC1; p=quarantine; pct=100; rua=mailto:hallo@mitda.de"` (start with `p=none` for two weeks and read the reports first).
3. `default._bimi.mitda.de TXT "v=BIMI1; l=https://mitda.de/bimi.svg;"` (add `a=<certificate URL>` once there is a CMC or VMC).
4. Check with a BIMI validator, e.g. bimigroup.org.
