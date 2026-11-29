import { t } from '@/i18n';
import { Get } from '@/screens/site/get';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { ogImage, pageMeta, tabTitle } from '@/utils/seo';

export function generateMetadata(request: { url: string } | undefined) {
  return pageMeta({ path: '/get', title: tabTitle(t('get.title')), description: t('get.body', { city: DEFAULT_CITY_NAME }), image: ogImage('s', '/get'), request });
}

export default Get;
