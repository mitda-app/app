const keys = { x: { ArrowLeft: -1, ArrowRight: 1 }, y: { ArrowUp: -1, ArrowDown: 1 } } as const;

/**
 * Web: arrow keys (and Home / End) move the focus among the items of a menu or a tab list (WAI-ARIA), wrapping at the
 * ends. Hang it on the list's `onKeyDown`; `items` picks them inside it. `onMove` gets the newly focused item's index
 * (tabs select it). Other keys pass through.
 */
export type KeyEvent = { key: string; currentTarget: unknown; preventDefault: () => void };

export function arrowFocus(e: KeyEvent, items: string, axis: 'x' | 'y', onMove?: (index: number) => void) {
  const step = (keys[axis] as Record<string, number>)[e.key];
  if (!step && e.key !== 'Home' && e.key !== 'End') return;
  const list = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(items)];
  if (!list.length) return;
  e.preventDefault();
  // Focus outside every item: the first step lands on the first (down) or the last (up).
  const at = list.findIndex((el) => el.contains(document.activeElement));
  const from = at < 0 ? (step > 0 ? -1 : 0) : at;
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : (from + step + list.length) % list.length;
  list[next].focus();
  onMove?.(next);
}
