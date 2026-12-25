# Social films

Short vertical films (1080 × 1920, 60 fps) for TikTok, Reels and Shorts, drawn in code. One folder per film; the MP4s land in `social/out/` (not in git).

```sh
node social/render.mjs doch                  # doch.mp4, and doch-no-music.mp4 for a track from the app's own library
node social/render.mjs doch --at=0,2.7,6.0   # only those moments, as a contact sheet
```

- `index.html` draws the film: `film(t)` depends on the time only. The friend's body is a spring simulation, run once at load over two rounds, so the loop closes.
- `beats.json` holds every moment; picture and sound both read it. The beat is 90 bpm (0.667 s): a new track means new times here.
- `sound.mjs` cuts a real track and recorded sounds. Every file in `audio/` is listed in `audio/CREDITS.md` with where it is from and its licence.

## Rules (owner, 2026-12-25, after the first cut looked AI-made)

- **One film says one thing.** Here: one word in one sentence gets replaced. No lists of what the app can do.
- Type and the friend, nothing else: no icons, no skyline, no drawn objects, no colour circles pouring over the picture.
- No computed sound effects or music. Recorded sounds, a track made by a person, with a licence that allows adverts.
- Everything that moves fast is blurred (`shutter`: 1 = open for the whole frame), and nothing he does starts or stops with a jolt.
- He is the full stop, and in the end the dot of the address.
- No words or faces under the apps' buttons (right 90 px, lower down 120 px; bottom 320 px; top 110 px).
- No alcohol in films with the friends ([AGE.md](../docs/tech/AGE.md)). Colours, type and tone: [BRAND.md](../docs/design/BRAND.md).
- Posting: turn on the platform's setting for promoting your own business.
