import { Image } from 'expo-image';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { avatar, stubMaxScale } from '@/constants/theme';

/**
 * How a brand's campaign looks (docs/tech/CAMPAIGNS.md): its colours are data, checked for contrast when saved, and the
 * one place where a colour is not the theme's.
 */
export type CampaignLook = { name: string; color: string; onColor: string; accent: string; logoUrl?: string | null; line?: string | null };

/**
 * A brand's round logo: its picture, or without one its initial on `onColor` in `color` with an `accent` ring.
 * @use The brand of a brand-funded deal, beside its name: the deal's poster (`DealBox`), a card's hem (`DealHem`, `sm`), the claim sheet, the brand's report and the editors of a campaign.
 * @not A person (`AvatarStack`). A Place's own picture. Our own mark (`BrandMark`).
 * @limit Decorative: the brand's name stands as text beside it, so it carries no label of its own. `sm` on one line of text, `lg` at the head of a block.
 */
export function CampaignLogo({ look, size = 'sm' }: { look: CampaignLook; size?: 'sm' | 'lg' }) {
  const box = avatar.size[size];
  const round = { width: box, height: box, borderRadius: box / 2 };
  if (look.logoUrl) return <Image source={{ uri: look.logoUrl }} contentFit="cover" accessible={false} style={[round, { backgroundColor: look.onColor }]} />;
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[round, { alignItems: 'center', justifyContent: 'center', backgroundColor: look.onColor, borderWidth: avatar.ring, borderColor: look.accent }]}>
      <ThemedText variant={size === 'lg' ? 'displayStub' : 'label'} maxFontSizeMultiplier={stubMaxScale} style={{ color: look.color }}>
        {look.name.trim().charAt(0).toUpperCase()}
      </ThemedText>
    </View>
  );
}
