# Behavioural psychology audit (2026-12-10)

> Where the app works against how people decide, wait and remember. 56 findings from a read of the code at version 1.46 (working tree): 13 high, 24 medium, 18 low, 1 to confirm. Nothing was run or seen on a device, so each finding is a statement about the code, and every wait length is inferred.
> [CONSISTENCY.md](CONSISTENCY.md) and [UI_REVIEW.md](UI_REVIEW.md) are not repeated here; an overlap is marked "(CONSISTENCY)".
> The twelve findings marked **✓** were read again line by line after the first pass. The rest were read once, by one reader per area.
> Nothing here is built. Delete a finding when it is fixed. Delete the file when it is empty.

Every proposal keeps the house rules: no invented waiting, no fake scarcity, no public low counts, our own sheets, existing components first.

## Verdict by principle

| Principle | State | Why |
|---|---|---|
| Goal-Gradient | Good in the consumer app, broken in one venue spot | Setup has step dots, the plan bar counts, the deal ladder counts down. The venue "Dein Start" bar measures something else than the list under it. |
| Peak-End | The weakest of the five | The setup ending, the redeem flood and the vote result are made with care. The main loop (plan, then share) ends on nothing, and so do sign-in for a returning user, account deletion and a venue's first submission. |
| Labor Illusion | Three real gaps at trust moments | Activating a deal in front of staff, signing in with Apple or Google and building the share picture all do seconds of real work behind an unchanged screen. |
| Von Restorff | Strong | One filled button per view holds everywhere in the app and `design:check` enforces it. The misses are cards where every action is `plain`. |
| Choice Overload | Good for guests, heavy for venues | Four tabs, three rails, capped lists. The event form shows everything at once against a 60-second goal. |

## 1. Goal-Gradient

| # | Sev. | Where | Now | Change |
|---|---|---|---|---|
| G1 ✓ | high | `src/screens/manage/home.tsx:212-242` (`Journey`) | The bar has `organizer.trustAfter` segments filled by `approvedCount`; the list under it has five steps. A venue that is accepted, has a full profile and is live has three ticks and an empty bar. The bar is hidden from screen readers. | Fill the bar from `steps.filter(s => s.done).length` of `steps.length`, which keeps the pre-ticked "Angenommen". Say the approvals count in the hint only once event and deal are ticked. Give the first open step headline weight. |
| G2 | high | `src/screens/feed/index.tsx:752` (only `<PlanBar />`), `src/screens/feed/event-card.tsx:185`, `src/utils/add-to-plan.ts:25` | A "+" in search, on a surprise stop or on a list card only swaps the icon: no count, no "one more". At five, `'full'` gives an error haptic and no words. The detail toast says "1 im Plan" without what is missing. | Mount `<PlanBar />` in `Search`. In `useAddToPlan` show `plan.needMore` while `planSize() < PLAN_MIN`, else `plan.count`. In `PlanToggle` show `plan.max` as a toast where no bar is mounted. |
| G3 | med | `src/screens/plans/cards.tsx:191-199`, `src/screens/vote/options.tsx:388`, `src/screens/vote/evening.tsx:96-99` | While voting the ladder says "Noch 1, dann: Pitcher". Once the plan is fixed the line turns into the static `feed.deal`, at the moment one more friend could still be pulled in. | Hero: `missingFor(item.deal.minGroupSize, item.people)` (`convex/lib/social.ts:118`) with `vote.dealMore` / `vote.dealHave` in a `Swap`, as `RoundRow` does (`round/index.tsx:69-73`). Vote page: the same strings for `won && !step?.reached && step?.next`. |
| G4 | med | `src/screens/manage/join.tsx:102-131` (`PendingCard`); copies at `setup/index.tsx:39-64`, `site/testflight.tsx:128-132`, `site/venue-start.tsx:118-140` | The three-step story (`STEPS`, `join.tsx:36-40`) shows before sending only. While waiting, "step 1 of 3 done, we are checking" is never visible. Three hand-built step indicators exist, no shared one. | Lift `Way` from `venue-start.tsx` into `src/components/steps.tsx` as `Steps({ steps, at })`, with the setup dots as its compact form. Use it in `PendingCard` with `at={1}`. |
| G5 | low | `src/screens/redeem/pick.tsx:104` | The claim sheet's status line is empty when a tier fits; the next tier is only implied by dimmed rows. | `status={{ text: step.next ? t('vote.dealMore', …) : undefined }}` from `ladder(offer.tiers, size)`. The line's room is reserved already. |
| G6 | low | `src/screens/setup/index.tsx:221-229` | With no interest picked the filled button still says "Weiter" and saves an empty list. | Label only: `picked.length ? t('setup.nextCount', { count }) : t('setup.skip')`. |

## 2. Peak-End

| # | Sev. | Where | Now | Change |
|---|---|---|---|---|
| P1 ✓ | high | `src/hooks/use-share-plan.ts:47-49`, `src/screens/share/index.tsx:219-230`, `src/utils/share.ts:40` | The plan is created, the tray is cleared, the share sheet opens over the feed. After sharing the sheet is unchanged (a note shows for `'copied'` only) and closing it leaves the user on the feed with no trace of the plan. `shareLink` returns `'shared'` for a dismissal too, so the sheet cannot tell. | Return `'dismissed'` from `shareLink` (callers branch on copied and failed only). On a real `'shared'`: `haptic.success()` and a status note ("Link ist raus. Wer abstimmt, siehst du in Pläne."). On close land on `/v/[token]`, as the surprise flow does (`surprise/index.tsx:286-301`). Owner decision: the landing page. |
| P2 ✓ | high | `src/screens/vote/index.tsx:130-133`, `:220-229` | Once the plan is fixed the share button still sends "Was machen wir? 🗳️" and drops to `tonal`. Others see "Leute dazuholen" on a closed vote. The result has no main action. | `share(winner ? t('vote.fixedOn', { title: winner.title }) : undefined)`, `variant={main}` when `plan.mine && winner && !winner.cancelled`, label `action.share` for everyone once there is a winner. |
| P3 | high | `src/components/setup-gate.tsx:71`, `src/app/auth/link.tsx:28-34`, `src/components/sign-in.tsx:311-313` | A returning user's sign-in ends in `router.back()` or `router.replace('/')`. Nothing says "you're in"; only first-timers get `DoneStep`. | A watcher next to `HomeNudge` (`_layout.tsx:122`): when `isAuthenticated` turns true with `me.setupDoneAt` set, `toast.show(t('auth.welcomeBack', { name }), { hand: true })`. |
| P4 | high | `src/screens/account/edit.tsx:127-135`, `src/i18n/de.ts:513` | After the hold, three real steps run behind one busy button, then the sheet drops and Konto shows the sign-in buttons. `deleteConfirm` names account, sign-in data and votes; the server also removes lists, crew, follows, rounds and visits (`convex/users.ts:20-25`). | Keep the sheet open on success as `Sheet kind="moment"` saying what is gone and that age and home stay on this phone. Extend `account.deleteConfirm` to the full list. |
| P5 | high | `src/screens/manage/content/shared.tsx:92-107` (`Done`), `src/i18n/manage/content.ts:40-48` | A new venue's first event ends on a clock icon, "In Prüfung", "Du musst nichts weiter tun." and "Fertig". Not what is checked, not how long, no next step. The body says "er/ihn" for "das Event" too. | Rewrite `doneBody.pending` from what `guide.ts:94-95` already states. Neutral wording per kind. A second action for the other half of the start ("Jetzt noch ein Deal") while the stage is `first` or `review`. A duration only if the owner commits to one. (CONSISTENCY D3 wants this page gone; the copy then moves to `savedText`.) |
| P6 | med | `src/screens/plans/actions.ts:41-46`, `src/screens/vote/index.tsx:109` | Fixing from the vote page has no haptic and no motion: the headline swaps and the options re-sort. The `Pop` plays later, on the Pläne tab. | Keep the previous `plan.status` in a ref; on open to locked call `haptic.success()` and wrap the won card in `<Pop play>`. |
| P7 | med | `src/screens/redeem/live.tsx:442-449` | An expired claim says "Sicher dir den Deal noch mal auf der Seite des Places"; the only button closes. | Add `placeId` to the `redemptions.get` payload (additive, safe for older builds), then a main action to `/p/[id]` with close as the plain second button. |
| P8 | med | `src/components/sign-in.tsx:413-424`, `src/i18n/de.ts:584-585`, `src/app/auth/link.tsx:57` | "Forder einfach einen neuen an", but the view has no such button. A dead link's "Neuen Link anfordern" lands on the Konto tab, where the address must be typed again. | Make the tonal button a resend (`onPress={send}`, `busy={pending}`). Dead link: `router.replace('/welcome?email=1')`. |
| P9 | med | `src/screens/search/index.tsx:265-273` | "Nichts gefunden … Den Ort änderst du in Entdecken": the user leaves, changes the town, comes back and types again. | Conditional action: `setPlace(undefined)` as "Überall suchen" when narrowed, `setCategory(undefined)` when a chip caused the miss, else `toFeed`. |
| P10 | med | `src/screens/manage/content/event.tsx:278-291`, `src/screens/manage/join.tsx:158-212` | "Wiederholt sich" replaces the form and carries title and place only: start, subtitle, description, preset and picture are dropped. The join form has six fields and no leave guard. | Move the row under `Templates`, before anything is typed, or pass the other fields too. `useLeaveGuard(dirty)` in `JoinForm`. |
| P11 | med | `src/components/toast.tsx:17`, `:79`, `:97-116` | About 20 of 65 toasts report a failure. They look and last exactly like "Gespeichert.", with no retry. | `error?: boolean` and `retry?: () => void` on the options: warning icon in the `hand` slot, the longer duration, the undo slot labelled `common.retry`. |
| P12 | med | `src/components/detail.tsx:369-380`, `src/screens/manage/page.tsx:57`, `src/components/screen-state.tsx:117` | Offline, event, place and round pages stay on their skeleton forever. Where the offline message exists, "Noch mal versuchen" swaps it for eight seconds of skeleton and shows it again. | `useOffline` inside `DetailSkeleton` and `PageSkeleton` (CONSISTENCY). In `useOffline` restart the wait only when connected; else keep the message and add "Immer noch kein Netz." |
| P13 | med | `src/screens/manage/content/deal.tsx:184`, `:389-391`, `content/event.tsx:240` | A missing alcohol answer or start time fails in the pinned bar; the field itself is not marked. | `setTried(true)` and the error in the section footer, as the tiers do (`deal.tsx:321`). `DateTimeField` has an `error` prop that is unused here. |
| P14 | low | `src/screens/list/index.tsx:112-122` | Saving is a haptic and an icon swap. Picking a list is long-press only, taught by the accessibility hint alone. | On a save, a toast saying where it went and that holding picks a list, shown a few times through `useTip`. |
| P15 | low | `src/screens/age/index.tsx:114-118` | "Passt" buzzes success and closes before `setBirth` resolves; a refusal arrives as a toast after the sheet is gone. | Await it; on refusal keep the sheet and set its `status`. |
| P16 | low | `src/screens/redeem/live.tsx:456-481` | The receipt ends in "Fertig". The loop's last step, getting home, is not offered although the place's position is known. | One row under the receipt that opens the way-home sheet. |
| P17 | low | `src/components/screen-state.tsx:71`; `drop/index.tsx:111`, `home/index.tsx:155`, `feed/place-sheet.tsx:89` | Three guest-facing empty states have no next step. `Message`'s action cannot be busy (`update-gate.tsx:92` works around it). | `busy`, `busyLabel` and `href` on `action`; then give the three their step. |
| P18 | low | `src/components/toast.tsx:68-74` | The `hand` marker for the two friendly toasts is dropped on Android. | Fire `useBlobMoment()('hello')` there, or say in the type that `hand` is iOS and web only. |

## 3. Labor Illusion

Only where real work takes real time. The stages named are the ones in the code.

| # | Sev. | Where | Now | Change |
|---|---|---|---|---|
| L1 ✓ | high | `src/screens/redeem/live.tsx:224-279`, `:329-335` | After the hold, in front of staff, the bar is a dimmed button with its idle label for up to 18 seconds (permission, position fix up to `FIX_WAIT_MS`, server call up to `SEND_WAIT_MS`). The card above still says "halt unten gedrückt". | `const [stage, setStage] = useState<'fix' \| 'send'>()` in `ClaimedScreen`, set before `getCurrentPositionAsync` and before `activate`. `NearCard` takes it as a prop that wins in its row: `fix` reuses `redeem.claimed.near.locating`, `send` is one new string ("Wird aktiviert …"). |
| L2 ✓ | high | `src/components/sign-in.tsx:223-231`, `:155-186` | After the Apple or Google sheet closes, the server checks the token while both buttons look idle and stay tappable. No guard against a second tap. 13 call sites. | `busy` state around `run` (return early when set, clear in `finally`), `disabled` on both buttons, and `StatusLine` at `:240` shows a new `auth.signingIn` ("Wir melden dich an …"). |
| L3 ✓ | high | `src/screens/share/index.tsx:231-243`, `:270` | "Als Bild & Text teilen" copies the text, downloads the drawn picture and opens the system share. No `busy`, no guard: it looks dead for seconds and a second tap starts a second download. | `imaging` state, early return, `busy={imaging}`, and a note modelled on `action.storyPreparing`. |
| L4 | med | `src/components/button.tsx:68-73`; about 80 `busy=` sites | `busy` is a 50 % dim with the same label, the same look as disabled. Only five sites swap the label. | `busyLabel?: string` on `Button` and `Fab` (the `Swap` at `:109` cross-fades already); `FormScreen` and `Submit` pass it through. Use it at the slow sites only: `manage/description.tsx:65` (draft), `legal/sheets.tsx:84` (data export), `update-gate.tsx:93`, `sign-in.tsx:452` and `:335`. |
| L5 | med | `src/app/auth/link.tsx:61-63`, `src/app/s/[code].tsx:28` | Redeeming an emailed link shows one grey block. A scanned venue sign opens on a blank screen, forever when offline. | Link: `ScreenMessage` with "Wir melden dich an …". Sign: `<DetailSkeleton />`, the shape of the page that follows. |
| L6 | med | `src/components/near.tsx:85-98`, `src/hooks/use-near.ts:25-36` | The locate button shows nothing between the permission prompt and the camera flight. A failed fix is swallowed. | `busy` on `IconButton`, set while locating; a toast when permission is there and no position comes. |
| L7 | med | `src/components/claim-guest-votes.tsx:16` | On sign-up a guest's votes and plans are attached silently; the returned count is thrown away. The guest signed up to keep them. | `.then((n) => n > 0 && toast.show(t('…'), { hand: true }))`: "Deine Stimmen sind jetzt in deinem Konto." |
| L8 | med | `src/screens/setup/index.tsx:349-358` | Each setup step awaits its save with no busy state: on a slow line "Weiter" looks dead and can be tapped twice. | `busy` in `Setup.save`, passed to the three step buttons. |
| L9 | low | `src/screens/manage/image.tsx:60-74` | The picked photo appears only after the upload. On failure it is gone. | `set({ uploading: true, preview: file.uri })` before `run`; clear it on failure. |
| L10 | low | `src/screens/manage/admin/more.tsx:104-121` | "Adopt curated" runs up to 50 batched calls with no confirm, no busy, no count. | `useRun`, a confirm, and the running count in a `StatusLine`, as `manage/thread/view.tsx:633-655` does. |
| L11 | check | `src/hooks/use-run.ts:20-39` | An action started offline may stay busy with no word (47 sites). Not verified: it rests on the client queueing calls while disconnected. | If confirmed: `error ?? (busy && !connected ? t('common.offlineAction') : undefined)` in `useRun`, no call-site change. |

The other direction, one case: `src/screens/surprise/index.tsx:142-149` holds every shuffle for at least 1100 ms (`theme.ts:747`) "so the deck is seen even when the answer is instant". That is waiting the work does not need. Owner decision: keep it as a delight moment, or cut the floor to the 350 ms the gather needs.

## 4. Von Restorff

| # | Sev. | Where | Now | Change |
|---|---|---|---|---|
| V1 ✓ | high | `src/screens/plans/cards.tsx:265-275` | "Link teilen", "Festmachen" and the bin are all `plain`. A card under "Braucht dich" gives the one thing it asks for the weight of delete. | `variant={ready ? 'tonal' : 'plain'}` on Festmachen; `variant={plan.mine && counted === 0 ? 'tonal' : 'plain'}` on Link teilen. Never both. |
| V2 | med | `src/screens/manage/home.tsx:158`, `:199-209`, `:436-447`, `:554-572` | In a venue's first stage "Event anlegen" is on screen three times and a new deal four times; the profile gaps are named three times. | Skip the "Schnell anlegen" block while the stage is `hidden`, `profile` or `first`. Drop the gap list from the status card body. |
| V3 | med | `src/screens/site/index.tsx:101-104` | The venue band has a filled "Place eintragen" and a link "So funktioniert's für Sie", both to `/for-places`. The button promises a form and lands on a pitch. | Button to `/for-places/start`, link stays. |
| V4 | med | `src/screens/manage/admin/users.tsx:75-129` | Up to five actions in a row, three red, delete weighted like a ban. | One tonal action in the row; full ban and delete into the tile's `menu`, destructive last. (CONSISTENCY) |
| V5 | low | `src/screens/feed/filter-sheet.tsx:129` | At zero results the filled button reads "Nichts dabei" and still closes onto an empty feed. | `disabled={shown === 0}`: "Zurücksetzen" is then the one live action. |
| V6 | low | `src/screens/manage/home.tsx:554-562`, `:604-609` | On a running venue's phone the one filled button ("Deal für heute") is the last element. | Actions block right after `top` on a phone. The order comes from the agreed mock-up, so owner decision. |
| V7 | low | `src/screens/site/venues.tsx:51`, `:67`, `:79`, `:105` | One jump has three names: "Eintrag suchen", "Place eintragen", "Gründungspartner werden". | One verb for the pill and the bar. |

## 5. Choice Overload

| # | Sev. | Where | Now | Change |
|---|---|---|---|---|
| C1 | high | `src/screens/manage/content/event.tsx:224-301` | A new event shows, before "Mehr Angaben": templates, title, subtitle, start, end switch, description, place chips, eight presets, the whole image section, "Wiederholt sich" and the programme. Nothing marks required. Start has no default. The goal is under 60 seconds. | Title, start, place and presets on top. `ImageSection`, `ProgramSection` and the end switch into the existing `more` block (open when editing). |
| C2 ✓ | med | `src/screens/share/index.tsx:256-272` | Up to five actions at once, plus "Wann?" and the name field. The link is the one filled button and picture & text is plain, as the brief asks; three tonal follow-ups sit between them. | Render `CrewNotifyButton` and `NotifyMeButton` only after the link went out (`sent`). With P1's landing, "Zur Abstimmung" can go. |
| C3 | med | `src/screens/search/index.tsx:232-234`, `src/screens/feed/filter-sheet.tsx:96-104` | Fifteen category chips in one run in key order; Bar, Club, Biergarten and Café are positions 12 to 15, off screen. With "Alles" the filter page shows 27 chips. | Two groups (`EVENT_CATEGORIES` under `filter.events`, `VENUE_KINDS` under `filter.places`). In search, venue kinds first in the evening (`isEvening`). |
| C4 | med | `src/screens/manage/facts/kit.tsx:209`, `src/screens/manage/home.tsx` ("Dein Profil") | Heute renders every fact cell, up to 14, though five count toward the profile (`GAP_TOTAL`). | An `only` filter on `FactCells`: the five on Heute, all on the Place tab. |
| C5 | med | `src/screens/manage/admin/panes.tsx:483-503` | Assigning a venue (three sites) is one flat menu of every organizer, no search. | A sheet with `SearchField` and `ListRow selected`, as `feed/place-sheet.tsx` does. The pill stays for filters. |
| C6 | low | `src/screens/account/index.tsx:221-271` | About 13 rows in five untitled sections; "Meine Daten" and "Abmelden" share a group with "Einstellungen". | "Meine Daten" into the last section with sign-out and delete; a title on the profile group. (CONSISTENCY rule 21) |

## 6. Other principles

| # | Principle | Sev. | Where | Now | Change |
|---|---|---|---|---|---|
| X1 | Honest framing | high | `src/screens/setup/index.tsx:236-243`, `src/i18n/de.ts:755`, `:758`, `convex/lib/pushKinds.ts` | The one push ask says "Mehr schicken wir nicht.", but plans, places and morning are on by default once granted. The sample says "bevor's voll wird", implied scarcity. | Copy only: name the plan and place messages and that each can be turned off. Drop "bevor's voll wird". |
| X2 ✓ | Informed commitment | med | `src/screens/redeem/live.tsx:336-338` | "Danach läuft die Uhr: 10 Minuten" is in the fallback confirm only. Hold users, the default, never read it; the caption repeats the privacy line. | Caption becomes `t('redeem.claimed.askBody')`. No new string. |
| X3 ✓ | Zeigarnik | med | `src/utils/plan-tray.ts:19` | The tray is a module variable. Two collected options and "Fast ein Plan." are gone after an app kill or a web reload. | Write it through the `store` from `@/utils/guest` with a 24 h expiry, as `plans/fixed.ts` does. |
| X4 | One word, one meaning | low | `src/i18n/de.ts:485` against `:380` | "Dein Plan steht." at creation, before any vote; "steht" is the word for decided. | "Dein Plan ist fertig." |
| X5 | Fitts | low | `src/components/sign-in.tsx:321-335` | The code button is live with an empty field (spends an attempt), and six digits still need a tap. | `disabled` under six digits; submit at six. |
| X6 | Context | low | `src/screens/drop/index.tsx:101` | A guest asking for the Drop gets the nudge about following places. | `gate('push')`. |
| X7 | Discoverability | low | `src/screens/surprise/timeline.tsx:72-83` | "Behalten", the thing that makes a reshuffle cheap, is an icon without words. | `TipSpot` on the first stop from the second round on. |
| X8 | Consistency | low | `src/i18n/manage/guide.ts:94-95` | The guide hard-codes "Die ersten drei"; Heute uses `organizer.trustAfter`. | Interpolate the total. |

## Already right (keep, and reuse)

- **Progress:** setup dots with "Schritt n von m" (`setup/index.tsx:39-64`), the plan bar's "Noch was dazu" then count then action (`feed/plan-bar.tsx:39-46`), the deal ladder that counts down with the user's own tap (`vote/options.tsx:345-351`), the venue sign-up's three steps (`site/venue-start.tsx:118-140`).
- **Endings:** "Lena ist mitda." (`setup/index.tsx:296-324`), the plum flood and receipt on activation (`redeem/live.tsx:494-548`), the vote result's pop on the hero (`plans/index.tsx:242-252`), the coin toss for a tie (`plans/coin.tsx`), "Wie war's?" then "Noch mal?" (`plans/visit-card.tsx:141`).
- **Honest waiting:** route legs show the engine's "ca." until the planner answers (`surprise/timeline.tsx:89-103`), "3 von 7" on uploads (`manage/thread/view.tsx:655`), server-backed timer rings.
- **One primary:** no view in the app pairs two filled buttons; `design:check` holds it.
- **Small choices:** four tabs and search, at most three rails, six nearest towns then search, presets and a default group size in the deal form, the age sheet that presets nothing.
- **Friction only where it cannot be undone:** `HoldToConfirm` for delete and activate.

## Order

1. **Trust, small:** L1, L2, L3, X1, X2, V1, P2, P8. Each is a few lines and none needs a mock-up.
2. **The main loop's ending:** P1 with C2, then G2, G3, X3. Needs the owner's word on where the share sheet lands.
3. **Venue start:** G1, P5, C1, P10, P13, V2.
4. **Shared parts:** L4 (`busyLabel`), G4 (`Steps`), P11 (error toast), P12 (offline).
5. The rest as their screens are touched.

## Not checked

- Nothing on a device: fold positions, timing and how long each wait really is.
- Not opened: `manage/thread/`, `team.tsx`, `costs.tsx`, `door-sign.tsx`, `messages.tsx`, `reports.tsx`, `content/series.tsx`, `content/lineup.tsx`, `site/creator.tsx`, `round/edit.tsx`, `round/help.tsx`, `crew/follow.tsx`, `account/sign-off.tsx`, the map components. `src/screens/manage/admin` was read for clear cases only.
- The public-count rule ("ghost town") in the hype and proof labels.
- Whether a message really goes out when a venue's entry is approved, which P5's copy leans on.
- L11's premise.
