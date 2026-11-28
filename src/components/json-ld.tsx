/**
 * schema.org data for search engines (docs/tech/SEO.md), web only.
 * shortcut: rendered in the browser after the data loads, not in the server's HTML; Google runs the page's JS and
 * reads it, other engines may not. A route `loader` would put it into the server's HTML if they matter.
 */
export function JsonLd({ data }: { data: object | null | undefined }) {
  if (process.env.EXPO_OS !== 'web' || !data) return null;
  // `<` escaped so a title can never close the script tag.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
