// The platforms a link can lead to that have a logo of ours to show (src/components/social-links.tsx `SocialLogo`):
// which one a typed address belongs to, and its name. Pure, so it runs in node tests and in the client.
// A new one: add it here, its outline as scripts/<slug>.svg, its slug to the loop in scripts/brand-assets.mjs and to `LOGOS`.

/** Slug → the name as the platform writes it, and the hosts its links live on (without "www." or "m."). */
export const PLATFORMS = {
  instagram: { name: 'Instagram', hosts: ['instagram.com', 'instagr.am'] },
  tiktok: { name: 'TikTok', hosts: ['tiktok.com'] },
  facebook: { name: 'Facebook', hosts: ['facebook.com', 'fb.com', 'fb.me'] },
  youtube: { name: 'YouTube', hosts: ['youtube.com', 'youtu.be'] },
  whatsapp: { name: 'WhatsApp', hosts: ['whatsapp.com', 'wa.me'] },
  spotify: { name: 'Spotify', hosts: ['spotify.com', 'spotify.link'] },
  soundcloud: { name: 'SoundCloud', hosts: ['soundcloud.com'] },
  x: { name: 'X', hosts: ['x.com', 'twitter.com'] },
  threads: { name: 'Threads', hosts: ['threads.net', 'threads.com'] },
  telegram: { name: 'Telegram', hosts: ['t.me', 'telegram.me'] },
  linkedin: { name: 'LinkedIn', hosts: ['linkedin.com'] },
  twitch: { name: 'Twitch', hosts: ['twitch.tv'] },
  bandcamp: { name: 'Bandcamp', hosts: ['bandcamp.com'] },
  mixcloud: { name: 'Mixcloud', hosts: ['mixcloud.com'] },
  applemusic: { name: 'Apple Music', hosts: ['music.apple.com'] },
  pinterest: { name: 'Pinterest', hosts: ['pinterest.com', 'pinterest.de', 'pin.it'] },
  snapchat: { name: 'Snapchat', hosts: ['snapchat.com'] },
  bluesky: { name: 'Bluesky', hosts: ['bsky.app'] },
  discord: { name: 'Discord', hosts: ['discord.gg', 'discord.com'] },
} as const;
export type Platform = keyof typeof PLATFORMS;

// After any "user:pass@" (https://instagram.com:x@evil.example goes to evil.example); a backslash ends the host as browsers read it.
const hostOf = (url: string) => /^https?:\/\/(?:[^/?#@\\]*@)?([^/?#:@\\]+)/i.exec(url.trim())?.[1].toLowerCase();

/** Which platform an address leads to, or null. A subdomain counts ("weltecho.bandcamp.com", "open.spotify.com"). */
export function platformOf(url: string): Platform | null {
  const host = hostOf(url);
  if (!host) return null;
  for (const slug of Object.keys(PLATFORMS) as Platform[]) if (PLATFORMS[slug].hosts.some((h) => host === h || host.endsWith(`.${h}`))) return slug;
  return null;
}

/** What to call a link by its address: the platform's name, else its host without "www." ("weltecho.de"). */
export const siteName = (url: string) => {
  const platform = platformOf(url);
  return platform ? PLATFORMS[platform].name : (hostOf(url)?.replace(/^www\./, '') ?? url);
};
