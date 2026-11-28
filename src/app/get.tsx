import { t } from '@/i18n';
import { Get } from '@/screens/site/get';
import { ogImage, pageMeta } from '@/utils/seo';

export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/get', title: t('get.title'), description: t('get.body', { city: 'Chemnitz' }), image: ogImage('s', '/get'), request });
}

export default Get;
