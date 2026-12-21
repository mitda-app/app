import type { ReactNode } from 'react';

/**
 * Native: the OS presents the sheet route (`sheetScreenOptions`), so there is nothing to draw around it. Web: sheet-modal.web.tsx.
 * @use Inside `Sheet` only: the frame of a sheet route on the web (a modal dialog card over a scrim, docked to the bottom on phones, centred on wide windows).
 * @not In a screen or a sheet route directly (`Sheet`). A custom centred dialog for picking or confirming (a sheet route with `Sheet`, or `confirm()`).
 * @limit Web draws it; on native it renders its children unchanged.
 */
export function SheetModal({ children }: { label: string; onClose: () => void; broad?: boolean; children: ReactNode }) {
  return children;
}
