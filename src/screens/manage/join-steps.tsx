import { StoryCard } from '@/components/story-card';
import { t } from '@/i18n';

const steps = () => [
  { icon: 'mail', text: t('manage.requests.steps.send') },
  { icon: 'shield', text: t('manage.requests.steps.check') },
  { icon: 'store', text: t('manage.requests.steps.setup') },
] as const;

/** What comes after the join form: on the join page above it, and signed out before the sign-in. */
export const JoinSteps = () => <StoryCard crew={['shop']} align="start" eyebrow={t('manage.requests.stepsEyebrow')} title={t('manage.requests.stepsTitle')} rows={steps()} />;
