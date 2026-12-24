import { useLocalSearchParams } from 'expo-router';

import { t } from '@/i18n';
import { HelpPage } from '@/screens/site/help';
import { articleOf, helpPath, isTopic } from '@/screens/site/help/articles';
import { appMeta, ogImage, pageMeta, tabTitle } from '@/utils/seo';

/** Search and link previews, rendered on the server (docs/tech/SITE.md "Help"): the question, and its answer as the description. */
export function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const slug = String(params.slug);
  const text = isTopic(slug) ? { title: t(`site.help.topics.${slug}.title`), short: t(`site.help.topics.${slug}.hint`) } : articleOf(slug)?.de;
  if (!text) return appMeta('mitda');
  return pageMeta({ path: helpPath(slug), title: tabTitle(text.title), description: text.short, image: ogImage('s', '/help'), request });
}

/** A topic or an article of the help centre. */
export default function HelpRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <HelpPage slug={slug} />;
}
