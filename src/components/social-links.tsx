import { Image } from 'expo-image';
import type { Href } from 'expo-router';
import { View, type ColorValue } from 'react-native';

import { SOCIALS } from '@convex/lib/profiles';
import { platformOf, type Platform } from '@convex/lib/socials';
import { Icon } from '@/components/icon';
import { Touchable } from '@/components/touchable';
import { colors, control, iconSize } from '@/constants/theme';
import { t } from '@/i18n';

// Rendered from scripts/<slug>.svg by scripts/brand-assets.mjs, in black: tinted here. One per platform in convex/lib/socials.ts.
const LOGOS: Record<Platform, number> = {
  instagram: require('@/assets/images/brand/instagram.png'),
  tiktok: require('@/assets/images/brand/tiktok.png'),
  facebook: require('@/assets/images/brand/facebook.png'),
  youtube: require('@/assets/images/brand/youtube.png'),
  whatsapp: require('@/assets/images/brand/whatsapp.png'),
  spotify: require('@/assets/images/brand/spotify.png'),
  soundcloud: require('@/assets/images/brand/soundcloud.png'),
  x: require('@/assets/images/brand/x.png'),
  threads: require('@/assets/images/brand/threads.png'),
  telegram: require('@/assets/images/brand/telegram.png'),
  linkedin: require('@/assets/images/brand/linkedin.png'),
  twitch: require('@/assets/images/brand/twitch.png'),
  bandcamp: require('@/assets/images/brand/bandcamp.png'),
  mixcloud: require('@/assets/images/brand/mixcloud.png'),
  applemusic: require('@/assets/images/brand/applemusic.png'),
  pinterest: require('@/assets/images/brand/pinterest.png'),
  snapchat: require('@/assets/images/brand/snapchat.png'),
  bluesky: require('@/assets/images/brand/bluesky.png'),
  discord: require('@/assets/images/brand/discord.png'),
};

/**
 * A platform's logo in one colour of ours (the marks allow a one-colour use), or the plain link icon for an address
 * that is on none of the platforms we have a logo for.
 * @use Beside a link's source where the platform is the point: a post's card (`LinkCard`). Inside `SocialLogo`.
 * @not A control's icon (`Icon`). A logo in its brand colours or gradient: one colour only, the surface's own.
 * @limit Decorative: the text or label next to it says the platform.
 */
export function SocialMark({ url, color = colors.secondaryLabel, size = 'button' }: { url: string; color?: ColorValue; size?: 'inline' | 'button' }) {
  const platform = platformOf(url);
  if (!platform) return <Icon name="link" size={size} color={color} />;
  return <Image source={LOGOS[platform]} tintColor={color as string} contentFit="contain" accessible={false} style={{ width: iconSize[size], height: iconSize[size] }} />;
}

/**
 * One profile as its platform's logo: a full touch target that opens the profile outside the app.
 * @use A row of profiles: ours (`SocialLinks`), a Place's on its link page.
 * @not A link with words of its own (`ListRow`). Sharing something (`ShareButton`).
 * @limit `label` names whose profile and where ("Weltecho auf Instagram"). On the web the link navigates by itself, so count a tap in `onPressIn`.
 */
export function SocialLogo({ url, label, color, onPressIn }: { url: string; label: string; color?: ColorValue; onPressIn?: () => void }) {
  return (
    <Touchable href={url as Href} accessibilityRole="link" accessibilityLabel={label} onPressIn={onPressIn} style={{ width: control.md, height: control.md, alignItems: 'center', justifyContent: 'center' }}>
      <SocialMark url={url} color={color} />
    </Touchable>
  );
}

/**
 * Our own Instagram and TikTok as their logos.
 * @use The foot of a surface that is ours: the site's footer, the foot of Konto.
 * @not A Place's profiles (`SocialLogo` per link). A place's or an author's post (`LinkCard`). More than once per page.
 * @limit Each logo is a full touch target and opens the profile outside the app.
 */
export function SocialLinks({ color = colors.secondaryLabel }: { color?: ColorValue }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {SOCIALS.map((s) => (
        <SocialLogo key={s.name} url={s.url} label={t('settings.social', { name: s.name })} color={color} />
      ))}
    </View>
  );
}
