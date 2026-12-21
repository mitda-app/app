import { useLocalSearchParams, useRouter } from 'expo-router';
import { createContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { DetailPane } from '@/components/detail';
import { Swap, useHydrated } from '@/components/motion';
import { useToastColumn } from '@/components/toast';
import { colors, manageLayout, WideBreakpoint } from '@/constants/theme';
import { EventDetail } from '@/screens/event';
import { PlaceDetail } from '@/screens/place';

/**
 * The guest app at the desk (wide web): rail, list, pane, the admin area's frame (owner, 2026-12-17). False on a phone,
 * on iOS and Android, and until the page is hydrated: the server knows no window, and the first client render must match its HTML.
 */
export function useDesk() {
  const { width } = useWindowDimensions();
  return useHydrated() && process.env.EXPO_OS === 'web' && width >= WideBreakpoint;
}

type Pick = { kind: 'e' | 'p'; id: string };
/**
 * What the desk's pane shows, for the list beside it: its row is marked (`ListRow` `selected`). `taken`: somebody picked
 * it (it is in the address), not the list's first entry standing in. Undefined off the desk.
 */
export const DeskPick = createContext<{ id: string; taken: boolean } | undefined>(undefined);
// A link to an event's or a place's page, as the cards and rows of a list carry it.
const pickOf = (href: string | null | undefined): Pick | undefined => {
  const m = /^\/(e|p)\/([^/?#]+)(?:[?#]|$)/.exec(href ?? '');
  return m ? { kind: m[1] as Pick['kind'], id: decodeURIComponent(m[2]) } : undefined;
};
const LINKS = 'a[href^="/e/"], a[href^="/p/"]';

/**
 * A list tab at the desk: the tab's screen keeps the list's column (and its scroll), and the event or place picked in
 * it opens beside it instead of as a pushed page. The pick is in the address (`?e=<id>` or `?p=<id>` on the tab's own
 * route), so a reload and a shared link keep it; with none, the pane shows the list's first entry. Below the desk's
 * width it is the screen alone, in the same tree, so crossing the breakpoint remounts nothing.
 * The cards stay the links they are: a plain click on one is taken here, a middle or modified click still opens the
 * full page in a new tab.
 */
export function Desk({ children }: { children: ReactNode }) {
  const desk = useDesk();
  useToastColumn(desk);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { e, p } = useLocalSearchParams<{ e?: string; p?: string }>();
  const frame = useRef<ComponentRef<typeof View>>(null);
  const list = useRef<ComponentRef<typeof View>>(null);
  const [first, setFirst] = useState<Pick>();
  // The list's first entry, kept current as the list changes (a filter, a new day): the right half is never empty.
  // A list with no entry for a moment (loading) keeps the one before, so the pane does not blank and refill.
  useEffect(() => {
    const el = list.current as unknown as HTMLElement | null;
    if (!desk || !el) return;
    const find = () => {
      const found = pickOf(el.querySelector(LINKS)?.getAttribute('href'));
      if (found) setFirst((was) => (was?.kind === found.kind && was.id === found.id ? was : found));
    };
    find();
    const seen = new MutationObserver(find);
    seen.observe(el, { childList: true, subtree: true });
    return () => seen.disconnect();
  }, [desk]);
  const pick: Pick | undefined = e ? { kind: 'e', id: e } : p ? { kind: 'p', id: p } : first;
  const taken = !!(e || p);

  // A click on a card or row, before the link gets it (the DOM's capture phase; the web's View passes no `onClickCapture`).
  useEffect(() => {
    const el = frame.current as unknown as HTMLElement | null;
    if (!desk || !el) return;
    const take = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      // The nearest control: a button inside a card (its +) keeps its own press.
      const link = (event.target as HTMLElement).closest('a, button, [role="button"]');
      const to = link?.tagName === 'A' ? pickOf(link.getAttribute('href')) : undefined;
      if (!to) return;
      // The link's own press still runs (what it counts); only its navigation is called off.
      event.preventDefault();
      router.setParams({ e: undefined, p: undefined, [to.kind]: to.id } as object);
    };
    el.addEventListener('click', take, true);
    return () => el.removeEventListener('click', take, true);
  }, [desk, router]);

  return (
    <View ref={frame} style={styles.frame}>
      <View ref={list} style={desk ? styles.list : styles.alone}>
        <DeskPick.Provider value={desk && pick ? { id: pick.id, taken } : undefined}>{children}</DeskPick.Provider>
      </View>
      {desk ? (
        <View style={styles.pane}>
          {pick ? (
            // The rail and the list take their widths; the pane has the rest.
            <DetailPane.Provider value={width - manageLayout.nav - manageLayout.list}>
              <Swap id={pick.id} style={styles.alone}>
                {pick.kind === 'e' ? <EventDetail id={pick.id} /> : <PlaceDetail id={pick.id} />}
              </Swap>
            </DetailPane.Provider>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, flexDirection: 'row' },
  alone: { flex: 1 },
  list: { width: manageLayout.list },
  pane: { flex: 1, minWidth: 0, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.separator, backgroundColor: colors.background },
});
