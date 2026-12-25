import { siteShell, space } from '@/constants/theme';

import { Band, P, Pitch } from '../shell';

/** The app's; the web's is hero.web.tsx. */
export function ChangelogHero({ title, lead }: { title: string; lead: string; from: string; to: string }) {
  return (
    <Band tone="poster" style={{ gap: space.md }}>
      <Pitch level={1} enter={0} style={siteShell.type.statement}>
        {title}
      </Pitch>
      <P lead enter={1}>
        {lead}
      </P>
    </Band>
  );
}
