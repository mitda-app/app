// Anti-fake marks for deal activation (docs/tech/MANAGE.md "Redemption"). No server imports: runs under node:test.
// Both are HMACs of a server secret, so a copied page or an old recording can't produce today's values.

/** Colour keys of the sign; the client maps them to `signColors` in the theme and to a spoken name. */
export const SIGN_COLORS = ['mint', 'yellow', 'orange', 'sky', 'violet', 'red', 'lime', 'white'] as const;
export type SignColor = (typeof SIGN_COLORS)[number];

// Short German animals, all different at a glance and when said across a bar. 64 × 8 colours = 512 signs a night.
const WORDS = [
  'Otter', 'Dachs', 'Fuchs', 'Igel', 'Luchs', 'Wal', 'Hai', 'Elch', 'Gans', 'Ente', 'Eule', 'Möwe', 'Specht', 'Rabe', 'Taube', 'Falke',
  'Biber', 'Hase', 'Maus', 'Ratte', 'Wolf', 'Bär', 'Panda', 'Koala', 'Lama', 'Zebra', 'Tiger', 'Löwe', 'Puma', 'Gecko', 'Kröte', 'Frosch',
  'Lachs', 'Hecht', 'Krake', 'Qualle', 'Robbe', 'Pinguin', 'Kiwi', 'Emu', 'Strauß', 'Storch', 'Kranich', 'Reh', 'Hirsch', 'Ziege', 'Schaf', 'Esel',
  'Pony', 'Yak', 'Bison', 'Nashorn', 'Nilpferd', 'Affe', 'Faultier', 'Wiesel', 'Marder', 'Hummel', 'Biene', 'Käfer', 'Falter', 'Schnecke', 'Hummer', 'Krabbe',
] as const;

async function hmac(secret: string, msg: string) {
  if (!secret) throw new Error('sign secret missing'); // fail closed: an empty key makes every sign guessable
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg)));
}

/** The sign of the night at a place: the same for staff and every guest who activates there that night. */
export async function daySign(secret: string, placeId: string, night: string): Promise<{ color: SignColor; word: string }> {
  const h = await hmac(secret, `sign:${placeId}:${night}`);
  return { color: SIGN_COLORS[h[0] % SIGN_COLORS.length], word: WORDS[h[1] % WORDS.length] };
}

/** Slots of the live code: it changes every 30 s. */
export const TICK_MS = 30_000;
export const tickSlot = (ms: number) => Math.floor(ms / TICK_MS);

/** The two-digit live code of one activation in one slot, shown on the guest's screen and the staff list at once. */
export async function liveCode(secret: string, redemptionId: string, slot: number) {
  const h = await hmac(secret, `tick:${redemptionId}:${slot}`);
  return String(((h[0] << 8) | h[1]) % 100).padStart(2, '0');
}
