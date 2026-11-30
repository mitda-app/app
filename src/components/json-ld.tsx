/**
 * schema.org data for search engines (docs/tech/SEO.md), web only.
 * shortcut: rendered in the browser after the data loads, not in the server's HTML; Google runs the page's JS and
 * reads it, other engines may not. A route `loader` would put it into the server's HTML if they matter.
 * @use schema.org data of a public content page for search engines: mounted in the event and place pages with the object from `utils/structured-data.ts` (`eventLd`, `placeLd`).
 * @not Anything a person should see: it renders a script tag only. Pages without a builder in `utils/structured-data.ts`: add the builder there first.
 * @limit Web only: nothing on native or while `data` is empty. It is rendered in the browser, not in the server's HTML.
 */
export function JsonLd({ data }: { data: object | null | undefined }) {
  if (process.env.EXPO_OS !== 'web' || !data) return null;
  // `<` escaped so a title can never close the script tag.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
