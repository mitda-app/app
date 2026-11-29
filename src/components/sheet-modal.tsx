import type { ReactNode } from 'react';

/** Native: the OS presents the sheet route (`sheetScreenOptions`), so there is nothing to draw around it. Web: sheet-modal.web.tsx. */
export function SheetModal({ children }: { label: string; onClose: () => void; children: ReactNode }) {
  return children;
}
