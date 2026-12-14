import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { MaterialSymbols_400Regular } from '@expo-google-fonts/material-symbols/400Regular';
import { MaterialSymbols_400Regular_Filled } from '@expo-google-fonts/material-symbols/400Regular_Filled';
import { Unbounded_800ExtraBold } from '@expo-google-fonts/unbounded/800ExtraBold';
import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import { Children, isValidElement, type PropsWithChildren, type ReactElement } from 'react';

import { canvas } from '@/constants/palette';
import { siteLd } from '@/utils/structured-data';

// Static, so no title can end up in it; `<` escaped all the same, like JsonLd.
const SITE_LD = JSON.stringify(siteLd()).replace(/</g, '\\u003c');

/**
 * The fonts, under the family names the root layout's useFonts and icon.tsx use, so the browser fetches each once and
 * text and icons in the server's HTML draw as soon as they arrive. Text swaps in its font; an icon waits for its own
 * (`block`), as a fallback font would show a box. `preload`: the display font and the icons, on nearly every page.
 * On the web a font module is its URL.
 */
const FONTS = [
  { family: 'Unbounded_800ExtraBold', src: Unbounded_800ExtraBold, display: 'swap', preload: true },
  { family: 'MaterialSymbols_400Regular', src: MaterialSymbols_400Regular, display: 'block', preload: false },
  { family: 'DMSans_400Regular', src: DMSans_400Regular, display: 'swap', preload: false },
  { family: 'DMSans_700Bold', src: DMSans_700Bold, display: 'swap', preload: false },
  { family: 'MaterialSymbols_400Regular_Filled', src: MaterialSymbols_400Regular_Filled, display: 'block', preload: true },
].map((font) => ({ ...font, src: String(font.src) }));
const FONT_CSS = FONTS.map((f) => `@font-face{font-family:'${f.family}';src:url('${f.src}') format('truetype');font-display:${f.display}}`).join('');

/**
 * The page's language, before any script runs (W21): the visitor's choice (Einstellungen, `mitda.language` in
 * localStorage), else English for an English browser, else German. The server always renders German, so for any other
 * language the app renders fresh instead of hydrating German markup (which would fail and re-render all the same).
 * A crawler stays German: Googlebot's browser says en-US, and search showed the English titles and copy.
 * src/i18n reads `<html lang>` back.
 */
const PAGE_LANGUAGE = `try{var s=localStorage.getItem('mitda.language'),n=((navigator.languages&&navigator.languages[0])||navigator.language||'').slice(0,2).toLowerCase(),l=s==='de'||s==='en'?s:n==='en'&&!/bot|crawl|spider|google|lighthouse/i.test(navigator.userAgent)?'en':'de';document.documentElement.lang=l;if(l!=='de')Object.defineProperty(globalThis,'__EXPO_ROUTER_HYDRATE__',{get:function(){return false},set:function(){}})}catch(e){}`;

/** Does the route's metadata include this tag? (`<meta name="robots">`, `<title>`.) */
const has = (nodes: unknown, test: (node: ReactElement<{ name?: string }>) => boolean) =>
  Children.toArray(nodes as never).some((node) => isValidElement<{ name?: string }>(node) && test(node));

/**
 * The web document. Expo's default with `lang="de"` (it says "en"): the site is German, and search engines and screen
 * readers go by it (docs/tech/SEO.md). Metadata from each route's `generateMetadata` arrives in `headNodes`; a route
 * without any is an app page: "mitda" and `noindex`. Icons are rendered from the logo by scripts/brand-assets.mjs.
 * No web manifest on purpose: the site must not be installable as a web app, people should get the real app.
 * The bar colour is the app's background (`colors.background` in the theme) in light and dark.
 */
export default function Root({ children }: PropsWithChildren) {
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } = useServerDocumentContext();
  const titled = has(headNodes, (node) => node.type === 'title');
  return (
    <html lang="de" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        {/* viewport-fit=cover: so env(safe-area-inset-*) is real, for the tab bar above the home indicator. Zoom stays on. */}
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
        <script dangerouslySetInnerHTML={{ __html: PAGE_LANGUAGE }} />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content={canvas.light.background} />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content={canvas.dark.background} />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        {FONTS.filter((f) => f.preload).map((f) => (
          <link key={f.family} rel="preload" href={f.src} as="font" type="font/ttf" crossOrigin="" />
        ))}
        <style dangerouslySetInnerHTML={{ __html: FONT_CSS }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: SITE_LD }} />
        <ScrollViewStyleReset />
        {titled ? null : <title>mitda</title>}
        {titled || has(headNodes, (node) => node.type === 'meta' && node.props.name === 'robots') ? null : <meta name="robots" content="noindex" />}
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
