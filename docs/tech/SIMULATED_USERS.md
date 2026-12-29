# Simulated users: AI personas and load

Two free ways to see the app through users' eyes before real ones arrive. Neither needs a test framework. A third, "Testpublikum" in the admin area, shows what the ranking puts first tonight for six made-up people (`lena`, `jonas`, `aylin` and `tim` from below, and two who fit a ranking better than a voter and a bar owner): [RANKING.md](RANKING.md#test-audience).

## AI personas (UX)

Sonnet subagents, each playing one person from [PRODUCT.md §5](../PRODUCT.md#5-target-users-priority-order), use the web app as a guest on a phone-sized screen and report where they got stuck. This finds confusing copy, dead ends and broken taps that no script would think to try. Results differ between runs, so this is a review, not a CI check.

**Driver:** `scripts/ux-drive.mjs`. One command per call; each session name keeps its own headless Chrome (its own profile, so its own guest device) open between calls. Every command prints the screenshot path, the tappable things on screen (numbered) and the visible text.

```
node scripts/ux-drive.mjs lena open ""        # no leading slash in Git Bash
node scripts/ux-drive.mjs lena tap 3
node scripts/ux-drive.mjs lena type "Kneipe"
node scripts/ux-drive.mjs lena scroll down    # or: scroll right 7 (a rail, at thing 7)
node scripts/ux-drive.mjs lena select 1 Mai  # a native dropdown (the age screen)
node scripts/ux-drive.mjs lena close
```

Screenshots stay in `%TEMP%/mitda-ux-shots/<session>/` after `close`, as the evidence in a report. Headless Chrome has no share sheet (its `navigator.share` never settles, which leaves a share button busy forever) and no clipboard, so the driver stubs both. The next `look` prints `app shared: …` / `app copied: …`.

**Check before you believe a finding.** Most false alarms in the first run came from driver gaps, not the app: a native `<select>` (now `select`), a stale thing number after the list changed, and a look taken before a scroll had finished. Reproduce a blocker yourself before you fix it.

**Target:** the exported web build, not Metro: several Chromes on the dev server make it answer "Requiring unknown module".

```
npx expo export -p web && node --env-file=.env.local scripts/web-server.mjs   # http://localhost:3000
```

It talks to the backend in `.env.local`, and personas make real guest plans and votes there: check first that it names a local backend, not the live one. Guests only: sign-in needs an email inbox or an Apple/Google account.

**Personas** (one subagent each, `model: sonnet`, all in parallel):

| Session | Who | Goal |
|---|---|---|
| `lena` | 19, first semester at TU, new in town | Find something for tonight and get 3 new friends to vote on it |
| `max` | 23, gets a vote link in the group chat, impatient | Open the link, vote, done in under a minute |
| `jonas` | 17, lives in Mittweida, no car | A party this weekend, and whether a train still gets him home |
| `aylin` | 26, tight budget, burned by subscription apps | A group deal for 6 friends; is it really free? |
| `tim` | 21, can't decide | Let the app plan the whole evening |
| `sandra` | 45, runs a bar | Get her weekly Kneipenquiz into the app |

Start the personas at `?from=link`: a browser that has never seen the feed is sent from `/` to the start page `/hello` ([SITE.md](SITE.md)). For a voter, make a plan first and give the agent `/v/<token>`.

**Brief for each agent:** who they are and the goal (above), the driver commands, "act like this person: impatient, no insider knowledge, read only what is on screen; look at the screenshots (Read the png)", a budget of about 40 commands, and the report: for every problem, how bad (blocker / confusing / polish), the screen (url), what they did, what they expected, what happened, and the screenshot path. Plus one line on whether they would keep the app. End with `close`.

## Load (backend)

`scripts/load-test.mjs` runs N guests against a Convex backend, each on its own WebSocket with its own IP (`X-Forwarded-For`). A guest opens Entdecken live (`feed.list` tonight + week, `feed.placePage`), opens 1–3 events, then either makes a plan or votes on one going round (`POST /vote`), and stays subscribed to it while the others vote (so each vote re-runs `plans.get` for everyone watching that plan). It prints p50/p95/p99/max per call and the errors.

```
node scripts/load-test.mjs --users 500 --ramp 60 --dwell 60
  --planners 0.25   share of guests who make a plan
  --exact-now       the exact clock as `now`, like app builds before 1.1.1 (default: rounded to 2 minutes, as the app does)
  --one-ip          one IP for all (a festival Wi-Fi): guests then count per device, the IP cap must not bite
```

**First run (2026-11-28, laptop Docker):** 1,000 guests with the exact clock as `now` got feed answers in seconds (p95 28 s), and 705 of them had their socket dropped. With one shared `now` the feed p95 was 16 ms, with no drops. Since 1.1.1 the app sends `now` rounded down to 2 minutes (`queryClock`, `src/utils/clock.ts`); builds before it still send the exact clock.

Sockets the backend closes under load (`TooManyConcurrentRequests`, code 1013) are silent in the Convex client: it just reconnects. The report counts them, and any of them fails the run. Run nothing else heavy on the machine at the same time: a web export running alongside made the backend look ~50× slower in the first run.

It refuses anything but localhost (it writes plans and votes); `--url <cloud> --site <http actions> --remote` for another test backend, never production.

**A local backend for it**, apart from the dev backend and its data (`-p mitda-load` gets its own volume):

```bash
docker compose -p mitda-load up -d backend
export CONVEX_SELF_HOSTED_URL=http://127.0.0.1:3210
export CONVEX_SELF_HOSTED_ADMIN_KEY="$(docker compose -p mitda-load exec backend ./generate_admin_key.sh | tail -1)"
npx convex env list    # must say "No environment variables set" on a fresh one: else you are on the dev backend
for k in RESEND_API_KEY AUTH_APPLE_CLIENT_ID AUTH_APPLE_TEAM_ID AUTH_APPLE_KEY_ID AUTH_APPLE_PRIVATE_KEY AUTH_GOOGLE_CLIENT_ID AUTH_GOOGLE_CLIENT_SECRET; do npx convex env set $k not-configured; done
npx convex env set SITE_URL http://localhost:3000 && npx convex env set IP_HASH_SALT load-test-salt
npx convex deploy -y
# done: docker compose -p mitda-load down -v
```

The exported variables beat `.env.local` for the CLI. Numbers from a laptop's Docker show where it breaks and which call is hot, not the production server's capacity; for that, run it from another machine against a staging copy of the production server.

What it doesn't cover: signed-in users (Convex Auth needs a real sign-in), deal claims, search, the share card renderer.
