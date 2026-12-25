import type { ReactNode } from 'react';

import { siteShell, space } from '@/constants/theme';

import { Band, P, Pitch } from '../shell';

/** The app's; the web's is hero.web.tsx. */
export function HelpHero({ title, lead, children }: { title: string; lead: string; asked: boolean; children: ReactNode }) {
  return (
    <Band tone="poster" style={{ gap: space.xxl }}>
      <Pitch level={1} enter={0} style={siteShell.type.statement}>
        {title}
      </Pitch>
      <P lead enter={1}>
        {lead}
      </P>
      {children}
    </Band>
  );
}
