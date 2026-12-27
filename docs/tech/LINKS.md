# Presse & Posts — articles and Instagram/TikTok posts

> Owner decision 2026-11-27: link press articles and local social posts to events, places and the city. Shown on event and place pages and in an "Aus Chemnitz" rail in Entdecken; venues add links to their own items, admins to anything. Preview picture wanted, no API key.
> Status: v1 built 2026-11-27, not yet tried on a device.

## What people see

- **Event and place pages:** a "Presse & Posts" rail of link cards (`LinkRail` in `src/components/link-card.tsx`), newest first, at most 10. Nothing while loading or when empty, and nothing for an event or place guests can't see (draft, in review, hidden): `links.forItem` checks that like the rail does; editors see their links in `forEditor`.
- **Entdecken:** "Aus Chemnitz", a rail of the links admins switched on (`inFeed`) during the last 60 days, newest first, at most 10, shown from one link. A card about an event or place says so ("Zu Atomino"); links about something no longer public drop out.
- **The card:** our copy of the preview picture, the source ("@handle · Instagram", "Freie Presse"), the title (headline or caption, at most 140 characters, else "Post auf Instagram" / "Video auf TikTok" / "Artikel").
- **From the feed** (owner, 2026-11-27): a card in "Aus Chemnitz" never opens the platform. It opens our event or place page (`?link=<id>`), where that post comes first in the rail and the section is scrolled to and lit up once (`Spotlight`, as Pläne's `?focus=people`). City links have no page of ours and still open the post.
- **Tap on a page:** Instagram and TikTok open with `Linking.openURL`, so iOS universal links / Android app links hand off to the installed app (else the browser); articles open in the in-app browser.

## Who adds links

- **Venues** (manager role and up): on their own events and places, in the event editor and the place editor. Live at once, no review (like opening hours); 30 adds per hour per person.
- **Admins:** on every event and place through the same editors ("act as venue") and the admin place editor; links about the city and the rail switch on *Admin → Presse & Posts* (`/manage/admin/links`). City links start in the rail. Admins can put a venue's link into the rail and remove any link.
- Per link: own title (empty = the page's), picture on/off, remove. Every change is in the audit log.
- Remove puts it in the [bin](BIN.md) for 30 days: off every page and the rail at once, back as it was with "Wiederherstellen" by whoever could remove it (the event's or Place's team, or us; a city link only us).

## How the preview is read (no key)

Instagram's oEmbed needs a Meta app and token; TikTok's oEmbed no longer returns a title or picture. Both, and nearly every news site, hand their Open Graph tags (`og:title`, `og:image`, `og:site_name`) to link-preview bots. `convex/links.ts` (`preview`, scheduled on add) fetches the page once with the `facebookexternalhit/1.1` user agent, reads at most the first 1 MB, and `convex/lib/links.ts` (`readPreview`, tested) takes:

| Platform | Title | Source |
|---|---|---|
| Instagram | the caption from `NAME on Instagram: "…"` | `@handle` from `og:url`, else NAME |
| TikTok | `og:description` if any (usually none) | `@handle` from the address (short links resolve first) |
| Web | `og:title`, else `<title>` | `og:site_name`, else the host |

The picture goes through `convex/mirror.ts` like every other picture (clients only get our storage copy, [DATA_MODEL.md](DATA_MODEL.md#own-copies-privacy)). That also matters because Instagram's picture URLs are signed and expire within days. Every fetch is limited to public https hosts, with each redirect checked (`fetchableUrl`). Pasted links lose tracking: Instagram and TikTok lose their whole query (`?igsh=`), other sites lose `utm_*`.

Until the preview is read, a link is `pending`: guests don't see it, and editors see "Vorschau wird geladen …". If the page can't be read, the card still shows its host, with no picture.

Tested 2026-11-27 from the dev deployment's server: an Instagram post, a TikTok video and a news page all gave title/source and a picture.

## Risks

- **It can break without warning.** Instagram and TikTok can stop serving tags to bots at any time. Then new links show only the host; existing cards keep their copied picture. The fix then is Meta's oEmbed with a token.
- **Rights:** see [LEGAL.md](LEGAL.md#open-before-launch). Press: only the headline is shown (German press publishers' right, § 87f UrhG, allows very short extracts). Preview pictures are a grey area; "Bild zeigen" switches one off, and remove takes it down.

## Not built

- Playing the video or post inside the app (needs the platforms' embed players, which load their trackers: a consent step first).
- Re-reading previews later; links on series (each date has its own).
- Platform-specific icons: Instagram and TikTok share one icon until `play` / newspaper icons are added to the theme (`shortcut:` in `link-card.tsx`).
