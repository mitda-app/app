// The start page's middle and end in the app: the same promises from the site's own blocks. The web's is hello.web.tsx.
import { t } from '@/i18n';

import { Features } from '../features';
import { PhoneStory } from '../phone';
import { FindScreen, GoScreen, VoteScreen } from '../screens';
import { Band, Closing, Pitch } from '../shell';

export function HelloStory() {
  return (
    <>
      <Features />
      <Band tone="soft">
        <Pitch>{t('site.how.title')}</Pitch>
        <PhoneStory
          steps={[
            { title: t('site.how.find'), body: t('site.how.findBody'), family: 'blue', screen: <FindScreen items={[]} /> },
            { title: t('site.how.vote'), body: t('site.how.voteBody'), family: 'yellow', screen: <VoteScreen items={[]} /> },
            { title: t('site.how.go'), body: t('site.how.goBody'), family: 'green', screen: <GoScreen items={[]} /> },
          ]}
        />
      </Band>
    </>
  );
}

export function HelloEnd({ onGo }: { onGo?: () => void }) {
  return <Closing hand title={t('site.closing.title')} cta={t('site.closing.cta')} onPress={onGo} />;
}
