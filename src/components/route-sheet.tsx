import { router, Stack, type Href } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

import { useGoBack } from '@/components/sheet';

// The sheet that is open, kept outside React: the page that asked renders its content, the route /edit-sheet shows it.
// One at a time, like `confirm()` (src/utils/confirm.ts).
type Open = { id: number; node: ReactNode; onClose: () => void };
let current: Open | undefined;
let nextId = 1;
const listeners = new Set<() => void>();
const set = (next: Open | undefined) => {
  current = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/**
 * A small editor of the dashboard on its own surface: the app's real sheet (the route /edit-sheet, presented by the
 * OS), with content that stays part of the page that opened it, so it reads and sets that page's state. Render it
 * while the sheet is open; swiping it away calls `onClose`, and unmounting it closes the sheet.
 * @use The one sheet for a small thing in Mein Place and the admin area: a link, a day, an act, a step of a deal. Its child is a `Sheet` body without `onClose` (it is a route).
 * @not A long form (a modal page with `FormScreen`). A question (`confirm()`). A sheet guests see with an address of its own (a sheet route). `SheetHost`: its drag is jumpy with a form inside and it leaves room under the actions.
 * @limit One at a time. No second sheet from inside it: a further step is a state of the same sheet (`Sheet` `onBack`), also the question before removing.
 */
export function RouteSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const [id] = useState(() => nextId++);
  // Swiped away: the route has let go of it, and nothing of a late render may bring it back.
  const gone = useRef(false);
  // Every render hands the route the content as it is now (a switch that saved, a field's new value).
  useLayoutEffect(() => {
    if (gone.current) return;
    set({
      id,
      node: children,
      onClose: () => {
        gone.current = true;
        onClose();
      },
    });
  });
  useEffect(() => {
    router.push('/edit-sheet' as Href);
    return () => {
      if (current?.id === id) set(undefined);
    };
  }, [id]);
  return null;
}

/**
 * /edit-sheet: shows what `RouteSheet` holds. Opened by a link or after a reload there is nothing to show, and it closes.
 * @use Only as the screen of the route /edit-sheet (src/app/edit-sheet.tsx).
 * @not Anywhere else: a page opens the sheet with `RouteSheet`.
 */
export function RouteSheetScreen() {
  const open = useSyncExternalStore(subscribe, () => current, () => undefined);
  const close = useGoBack();
  // The content stays while the sheet slides away.
  const [kept, setKept] = useState(open);
  if (open && open !== kept) setKept(open);
  const mine = useRef(kept);
  useEffect(() => {
    mine.current = kept;
  }, [kept]);
  useEffect(() => {
    if (!open) close();
  }, [open, close]);
  useEffect(
    () => () => {
      // Swiped away while it was still open: tell the page.
      const last = mine.current;
      if (last && current?.id === last.id) {
        set(undefined);
        last.onClose();
      }
    },
    [],
  );
  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      {kept?.node ?? null}
    </>
  );
}
