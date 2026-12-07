import { useNavigationContainerRef, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';

import { tabTitle } from '@/utils/seo';

type Ref = ReturnType<typeof useNavigationContainerRef>;

// A closing sheet hands focus back to what opened it (SheetModal): the page under it is no new page to announce.
let restored = false;
export const focusRestored = () => {
  restored = true;
};

/** The front screen's title, if it has one yet (a page that loads sets it once its data is in). */
const titleOf = (ref: Ref) => (ref.getCurrentOptions() as { title?: string } | undefined)?.title;

/**
 * Web: the browser tab's title follows the page in front, from its screen `title` (the one native uses for back labels),
 * the way the server's `generateMetadata` titles the first page. After a move to another page, focus goes to its
 * heading, so a screen reader announces where you are. Native: nothing.
 * @use Mounted once in the root layout (`src/app/_layout.tsx`), on the web only.
 * @not Anywhere but the root layout. Setting a page's title: that is the screen's `title` option (the layout's, or `Page` and `DetailPage` once the data is in).
 */
export function DocumentTitle() {
  const ref = useNavigationContainerRef();
  const pathname = usePathname();
  const first = useRef<string | null>(pathname);

  useEffect(() => {
    if (process.env.EXPO_OS !== 'web') return;
    // An untitled screen keeps the title it has: on the first page the server's, which may already know more.
    return ref.addListener('state', () => {
      const now = titleOf(ref);
      if (now) document.title = tabTitle(now);
    });
  }, [ref]);

  useEffect(() => {
    if (process.env.EXPO_OS !== 'web' || pathname === first.current) return;
    first.current = null;
    document.title = tabTitle(titleOf(ref));
    // shortcut: the container has no event for a title set later (a page whose data arrives), so look again a few
    // times; an event per screen option would need a hook in every screen.
    let tries = 0;
    const poll = setInterval(() => {
      const now = titleOf(ref);
      if (now) document.title = tabTitle(now);
      if (now || ++tries >= 20) clearInterval(poll);
    }, 250);
    // After the new page has rendered its heading (ScreenTitle is level 1 only on the page in front). A page whose code
    // still loads shows the old one a moment longer, and focus on it drops to the body once it hides: try again then.
    let attempts = 0;
    const moveFocus = () => {
      // A closing sheet hands focus back itself (it marks that just before this first runs).
      if (attempts++ === 0 && restored) return void (restored = false);
      const active = document.activeElement;
      // Stop inside a sheet that took focus, or, after the first go (focus is still on the link that was used), on
      // anything the visitor moved to that is not the body or a heading.
      const moved = attempts > 1 && active && active !== document.body && active.tagName !== 'H1';
      if (attempts > 8 || moved || active?.closest('dialog, [role="dialog"]')) return;
      // The front page's: pages under it stay in the document, hidden (the stack keeps them).
      const heading = [...document.querySelectorAll<HTMLElement>('h1')].filter((h) => h.getClientRects().length > 0).pop();
      if (heading && heading !== active) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
      focus = setTimeout(moveFocus, 250);
    };
    let focus = setTimeout(moveFocus);
    return () => {
      clearInterval(poll);
      clearTimeout(focus);
    };
  }, [pathname, ref]);

  return null;
}
