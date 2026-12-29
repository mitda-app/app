// The start page's middle and end in the app: the same promises from the site's own blocks. The web's is hello.web.tsx.
import { t } from '@/i18n';

import { Features } from '../features';
import { Band, Closing, Pitch, Steps } from '../shell';

export function HelloStory() {
  return (
    <>
      <Features />
      <Band tone="soft">
        <Pitch>{t('site.how.title')}</Pitch>
        <Steps
          steps={[
            { title: t('site.how.find'), body: t('site.how.findBody'), family: 'blue' },
            { title: t('site.how.vote'), body: t('site.how.voteBody'), family: 'yellow' },
            { title: t('site.how.go'), body: t('site.how.goBody'), family: 'green' },
          ]}
        />
      </Band>
    </>
  );
}

export function HelloEnd({ onGo }: { onGo?: () => void }) {
  return <Closing hand title={t('site.closing.title')} cta={t('site.closing.cta')} onPress={onGo} />;
}
