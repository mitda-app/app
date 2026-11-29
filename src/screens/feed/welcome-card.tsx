import { useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Appear } from '@/components/motion';
import { StoryCard } from '@/components/story-card';
import { firstName, useMe } from '@/hooks/use-me';
import { t } from '@/i18n';
import { learn, useTip } from '@/utils/tips';

/**
 * What mitda is for, at the top of Entdecken until the first + (`addToPlan` learns it) or its ×: the crew, a greeting
 * by name, the title, three steps. `scrollY` is the page's: a screen further down the card is out of sight and its crew
 * stops floating.
 */
export function WelcomeCard({ scrollY }: { scrollY: SharedValue<number> }) {
  const name = firstName(useMe()?.name);
  const show = useTip('intro');
  const { height } = useWindowDimensions();
  const [away, setAway] = useState(false);
  useAnimatedReaction(
    () => scrollY.get() > height,
    (now, before) => {
      if (now !== before) scheduleOnRN(setAway, now);
    },
  );
  if (!show) return null;
  return (
    <Appear>
      <StoryCard
        crew={['smiling', 'cheering', 'calm']}
        align="start"
        eyebrow={name ? t('tips.welcome.eyebrowName', { name }) : t('tips.welcome.eyebrow')}
        title={t('tips.welcome.title')}
        // Past 1.15× "Rausgehen." no longer fits a 375 pt phone's card and would break mid-word.
        titleMaxScale={1.15}
        rows={[
          { icon: 'search', text: t('tips.welcome.find') },
          { icon: 'addToPlan', text: t('tips.welcome.collect') },
          { icon: 'transit', text: t('tips.welcome.go') },
        ]}
        onClose={() => learn('intro')}
        closeLabel={t('tips.welcome.close')}
        still={away}
      />
    </Appear>
  );
}
