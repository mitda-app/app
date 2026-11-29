import { Lost } from '@/screens/site/lost';

/** The site's error page (docs/tech/SITE.md "Error pages"). */
export function RootError({ retry }: { retry: () => void }) {
  return <Lost kind="broken" retry={retry} />;
}
