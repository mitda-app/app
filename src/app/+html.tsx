import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

import { siteLd } from '@/utils/structured-data';

// Static, so no title can end up in it; `<` escaped all the same, like JsonLd.
const SITE_LD = JSON.stringify(siteLd()).replace(/</g, '\\u003c');

/**
 * The web document. Expo's default with `lang="de"` (it says "en"): the site is German, and search engines and screen
 * readers go by it (docs/tech/SEO.md). Metadata from each route's `generateMetadata` arrives in `headNodes`. Icons are
 * rendered from the logo by scripts/brand-assets.mjs; the bar colour is the flamingo of the site's posters.
 */
export default function Root({ children }: PropsWithChildren) {
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } = useServerDocumentContext();
  return (
    <html lang="de" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content="#FAC7E1" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: SITE_LD }} />
        <ScrollViewStyleReset />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
