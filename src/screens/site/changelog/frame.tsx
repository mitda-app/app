import type { ReactNode } from 'react';

/** The web's counter beside the versions is frame.web.tsx; in the app the list stands alone. */
export function Frame({ children }: { list: string; versions: readonly string[]; children: ReactNode }) {
  return children;
}
