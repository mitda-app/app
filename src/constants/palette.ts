/**
 * The colours as plain values, and which may sit on which (`pairings`). No imports: `scripts/design-check.mjs` and
 * its test read this file in Node. `theme.ts` turns these into platform colours and is what the app imports.
 * Spec: docs/design/FOUNDATIONS.md "Color".
 */
/**
 * The canvas (FOUNDATIONS.md "Semantic colors"): a very subtle brand tint on iOS and web. Android reads Material You
 * instead (theme.ts). `destructive` is the system red there; these are the web's values.
 */
export const canvas = {
  light: {
    background: '#FFFCFD', groupedBackground: '#F8F3F5', surface: '#F7F1F4', surfaceRaised: '#FFFFFF', fill: '#EEE6EA', separator: '#E0D6DB',
    label: '#2A0A1E', secondaryLabel: 'rgba(42, 10, 30, 0.64)', tertiaryLabel: 'rgba(42, 10, 30, 0.32)', destructive: '#FF3B30',
  },
  dark: {
    background: '#0D090B', groupedBackground: '#070506', surface: '#1C1619', surfaceRaised: '#2A2227', fill: '#382F34', separator: '#3A3035',
    label: '#FFF5FA', secondaryLabel: 'rgba(255, 245, 250, 0.64)', tertiaryLabel: 'rgba(255, 245, 250, 0.32)', destructive: '#FF453A',
  },
} as const;

/** Brand palette: fixed on every platform (does not follow dynamic color). Roles: docs/design/BRAND.md#colour. */
export const brandPalette = {
  // selected/onSelected: a picked chip, day, check or tab (ink on light, flamingo on dark). Blue (`accent`) is only the action.
  // dealText: plum as text, 5:1 on light surfaces; a lighter plum in dark (plum itself is 3:1 on dark surfaces).
  light: { accent: '#004AFD', onAccent: '#FFFFFF', accentContainer: '#FAC7E1', onAccentContainer: '#2A0A1E', deal: '#A5467C', onDeal: '#FFFFFF', dealText: '#A5467C', selected: '#2A0A1E', onSelected: '#FAC7E1' },
  dark: { accent: '#3A67FF', onAccent: '#FFFFFF', accentContainer: '#3A1430', onAccentContainer: '#FAC7E1', deal: '#A5467C', onDeal: '#FFFFFF', dealText: '#E58BBE', selected: '#FAC7E1', onSelected: '#2A0A1E' },
} as const;

/**
 * Category colours (BRAND.md "Category colours"): six families for the twelve categories. Poster colours, the same
 * in light and dark. `soft` = a large area (art background, a picked chip or sticker) with `on` (ink) text;
 * `strong` = a shape or a map pin, never text. Colour is never the only signal: the category mark or label stays.
 */
export const categoryColors = {
  pink: { soft: '#FAC7E1', strong: '#A5467C' },
  blue: { soft: '#C9D8FF', strong: '#004AFD' },
  violet: { soft: '#DDD0FF', strong: '#6B3FE0' },
  yellow: { soft: '#FFE9A3', strong: '#D99A00' },
  green: { soft: '#C6F0D6', strong: '#1F8F5F' },
  orange: { soft: '#FFD3B8', strong: '#E8591C' },
  /** Text and marks on any `soft`. */
  on: '#2A0A1E',
} as const;

/**
 * The traffic light of a row's tile or a card's mark (`ThumbIcon` `light`): all is well, something waits, you need to
 * act. Soft like the category colours, with the same ink on top. Everything without a light stays quiet.
 */
export const lightColors = { ok: categoryColors.green.soft, wait: categoryColors.yellow.soft, act: '#FFC2C4' } as const;

/** Text and fills on a fixed soft colour (a detail page's title block): ink in light and dark, like a poster. */
export const onSoft = { label: '#2A0A1E', secondaryLabel: 'rgba(42, 10, 30, 0.72)', fill: 'rgba(42, 10, 30, 0.08)' } as const;

/** `pill` = the kind pill that sits on top of a picture (also used over photos). */
export const brandArt = {
  pill: { event: { bg: '#2A0A1E', fg: '#FAC7E1' }, place: { bg: '#FAC7E1', fg: '#2A0A1E' } },
  /** Deal sticker: plum with a white edge, so it holds on any photo or art. */
  sticker: { bg: '#A5467C', fg: '#FFFFFF', edge: '#FFFFFF' },
  /** Social-proof sticker ("Neu", "Geheimtipp"): flamingo with ink text and the same white edge, tilted the other way. */
  proofSticker: { bg: '#FAC7E1', fg: '#2A0A1E', edge: '#FFFFFF' },
  /** Photo credit tag on a free stock photo: dark scrim so it reads on any picture. */
  credit: { bg: 'rgba(0, 0, 0, 0.55)', fg: '#FFFFFF' },
} as const;

/**
 * The sign of the night on a live deal and in Mein Place (docs/tech/MANAGE.md "Redemption"). Keys from convex/lib/sign.ts.
 * Bright and far apart so staff tell them apart at a glance in a dark bar; the same in light and dark. Ink sits on all of them.
 */
export const signColors = {
  mint: '#8FE3C0',
  yellow: '#FFD84D',
  orange: '#FF9A4D',
  sky: '#7CC7FF',
  violet: '#B79BFF',
  red: '#FF6B6B',
  lime: '#C6F24E',
  white: '#FFFFFF',
} as const;

export const brandSurface = {
  ink: '#2A0A1E',
  flamingo: '#FAC7E1',
  plum: '#A5467C',
  blue: '#004AFD',
  onBlue: '#FFFFFF',
  /** Translucent white for cards on the flamingo surface. */
  card: 'rgba(255, 255, 255, 0.55)',
  cardSelected: '#FFFFFF',
  /** Wide and soft: the plum starts early and stays light in the corner, never a dark smudge under text. */
  gradient: 'radial-gradient(140% 110% at 100% 100%, #BE6D9A 0%, #D98BB5 40%, #FAC7E1 80%)',
  /** Under a page of text (the vote page): the same glow, but never darker than ink text can stand on. */
  gradientSoft: 'radial-gradient(120% 90% at 100% 100%, #EBAACD 0%, #FAC7E1 60%)',
  /** The deal: plum with an ink corner, white text (`onDeal`), the same in light and dark. The live screen (the deal ticket's top is flat plum: the corner smudged against its light stub). */
  dealGradient: 'radial-gradient(120% 90% at 100% 100%, #2A0A1E 0%, #A5467C 75%)',
  sphere: 'radial-gradient(circle at 35% 35%, #ffd9ec, #A5467C 60%, #5a1d42)',
  sphereBlue: 'radial-gradient(circle at 35% 35%, #9fb6ff, #004AFD 65%, #00238a)',
  /** Text on an ink band (the start page's venue teaser): the dark poster's pair. */
  onInk: '#FAC7E1',
  onInkMuted: 'rgba(255, 240, 248, 0.92)',
  /** White on the deal's plum (`onDeal`) at three strengths: quiet text, an edge, a fill (the site's live-screen mock). */
  onDealMuted: 'rgba(255, 255, 255, 0.8)',
  onDealEdge: 'rgba(255, 255, 255, 0.4)',
  onDealFill: 'rgba(255, 255, 255, 0.2)',
  /**
   * The monthly recap on Mein Place "Heute" (docs/tech/MANAGE.md "Free now, paid later"): plum running into ink, the
   * same in light and dark. `recap` is the gradient's lightest stop: the solid ground and the one text is measured on.
   */
  recap: '#8E3A6A',
  recapGradient: 'linear-gradient(160deg, #8E3A6A 0%, #5E1F45 55%, #2A0A1E 100%)',
  /** The recap's foot strip ("0 € · Kosten für dich"): a darker band at its bottom. */
  recapFoot: 'rgba(20, 4, 14, 0.38)',
  /** Text on the recap: near-white (flamingo is too weak for small text there), and a quieter one for the note. */
  onRecap: '#FFF0F8',
  onRecapMuted: 'rgba(255, 240, 248, 0.82)',
  /** Shapes on the recap: the dim weekend bars, the seal's and the pill's edge, the foot's hairline. Bright ones are flamingo. */
  recapDim: 'rgba(250, 199, 225, 0.4)',
  recapEdge: 'rgba(250, 199, 225, 0.35)',
  /** The founding certificate ("Was kostet mitda?"): a plum glow in the corner of ink, and the faint big number on it. */
  certGlow: 'radial-gradient(80% 60% at 100% 100%, rgba(165, 70, 124, 0.55) 0%, rgba(165, 70, 124, 0) 70%)',
  inkFaint: 'rgba(250, 199, 225, 0.16)',
} as const;

/**
 * Full-screen brand poster: sign-in and setup only (BRAND.md "Full-screen brand moments"). No chrome, seen once.
 * Light = the flamingo poster; dark = ink with a plum glow, flamingo text. `base`: the band under it that holds the
 * action (`PosterBase`): ink under flamingo, a step darker under the ink poster; `brandSurface.onInk` text on both.
 * `paper`: what lies on the poster to be read or pressed (a sticker, a reason to sign in, the Drop's sample): opaque and
 * the brightest thing there (owner, 2026-12-21, mock-up `mockups/setup-rework-2.html`); `onPaper` text, `onPaperMuted` its second line.
 */
export const posterPalette = {
  light: { bg: '#FAC7E1', gradient: brandSurface.gradient, fg: '#2A0A1E', muted: 'rgba(42, 10, 30, 0.72)', card: 'rgba(255, 255, 255, 0.55)', on: '#2A0A1E', onFg: '#FAC7E1', base: '#2A0A1E', paper: '#FFFAFC', onPaper: '#2A0A1E', onPaperMuted: 'rgba(42, 10, 30, 0.72)' },
  dark: {
    bg: '#2A0A1E',
    gradient: 'radial-gradient(120% 90% at 100% 100%, #A5467C 0%, #5A1D42 40%, #2A0A1E 75%)',
    fg: '#FAC7E1',
    muted: 'rgba(255, 240, 248, 0.92)',
    card: 'rgba(255, 255, 255, 0.1)',
    on: '#FAC7E1',
    onFg: '#2A0A1E',
    base: '#140810',
    paper: '#40243A',
    onPaper: '#FFF0F8',
    onPaperMuted: 'rgba(255, 240, 248, 0.8)',
  },
} as const;

/**
 * Which text and icon colours may sit on which surface (FOUNDATIONS.md "Pairings"). An allow-list: a colour that is not
 * listed for the surface under it fails `npm run design:check`, whatever its contrast. Names are the ones code uses
 * (`colors.*`, `brand.*` from `useBrand()`, `poster.*` from `usePoster()`); `*` stands for every key.
 * `text`: must reach 4.5:1 in light and dark (palette.test.ts). `quiet`: placeholder and disabled text, no contrast floor.
 * `bare`: plain `ThemedText` (tone `label`) is right here; elsewhere it needs a tone, a colour or an `OnSoft` provider.
 */
export const pairings = {
  page: {
    surfaces: ['colors.background', 'colors.groupedBackground'],
    text: ['colors.label', 'colors.secondaryLabel', 'colors.destructive', 'brand.accent', 'brand.dealText', 'brand.selected'],
    quiet: ['colors.tertiaryLabel'],
    bare: true,
  },
  // Cards, raised rows, capsules. No accent text: the dark blue is 3.7:1 on a dark card (fill a button instead).
  raised: {
    surfaces: ['colors.surface', 'colors.surfaceRaised', 'colors.fill'],
    text: ['colors.label', 'colors.secondaryLabel', 'colors.destructive', 'brand.dealText', 'brand.selected'],
    quiet: ['colors.tertiaryLabel'],
    bare: true,
  },
  container: { surfaces: ['brand.accentContainer'], text: ['brand.onAccentContainer'] },
  selected: { surfaces: ['brand.selected'], text: ['brand.onSelected'] },
  action: { surfaces: ['brand.accent', 'brandSurface.blue'], text: ['brand.onAccent', 'brandSurface.onBlue'] },
  deal: {
    surfaces: ['brand.deal', 'brandSurface.plum', 'brandArt.sticker.bg'],
    text: ['brand.onDeal', 'brandArt.sticker.fg', 'brandSurface.onDealMuted'],
  },
  // Fixed light colours, the same in dark mode: ink only. Never blue, never plum, never the canvas labels.
  soft: {
    surfaces: ['brandSurface.flamingo', 'categoryColors.*.soft', 'lightColors.*', 'brandArt.proofSticker.bg', 'brandArt.pill.place.bg'],
    text: ['brandSurface.ink', 'categoryColors.on', 'onSoft.label', 'onSoft.secondaryLabel', 'brandArt.proofSticker.fg', 'brandArt.pill.place.fg'],
  },
  // The sign of the night: bright, some mid-tone, so only full ink.
  sign: { surfaces: ['signColors.*'], text: ['brandSurface.ink', 'categoryColors.on', 'onSoft.label'] },
  ink: {
    surfaces: ['brandSurface.ink', 'poster.base', 'categoryColors.on', 'brandArt.pill.event.bg'],
    text: ['brandSurface.onInk', 'brandSurface.onInkMuted', 'brandSurface.flamingo', 'categoryColors.*.soft', 'brandArt.pill.event.fg'],
    // The certificate's big number: decorative and hidden from screen readers.
    quiet: ['brandSurface.inkFaint'],
  },
  // The monthly recap: near-white only. Its bars and dots are shapes (flamingo, `recapDim`).
  recap: { surfaces: ['brandSurface.recap', 'brandSurface.recapFoot'], text: ['brandSurface.onRecap', 'brandSurface.onRecapMuted'] },
  poster: { surfaces: ['poster.bg'], text: ['poster.fg', 'poster.muted'], bare: true },
  posterChip: { surfaces: ['poster.on'], text: ['poster.onFg'] },
  posterPaper: { surfaces: ['poster.paper'], text: ['poster.onPaper', 'poster.onPaperMuted'] },
  // The public site's poster: CSS variables that follow the clock, so not measured here (theme.ts `sitePoster`).
  sitePoster: { surfaces: ['onPoster.bg'], text: ['onPoster.label', 'onPoster.secondaryLabel'], unmeasured: true },
  // A shape or a map pin. Never text on it.
  strong: { surfaces: ['categoryColors.*.strong'], text: [] },
} as const;

/** Every colour name a `pairings` entry may use, resolved for one scheme. */
export const paletteFor = (scheme: 'light' | 'dark') =>
  ({ colors: canvas[scheme], brand: brandPalette[scheme], poster: posterPalette[scheme], brandSurface, categoryColors, lightColors, signColors, onSoft, brandArt }) as const;
