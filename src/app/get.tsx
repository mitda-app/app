import { t } from '@/i18n';
import { Get } from '@/screens/site/get';

export function generateMetadata() {
  return { title: t('get.title'), description: t('get.body') };
}

export default Get;
