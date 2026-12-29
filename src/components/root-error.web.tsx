import { Lost } from '@/screens/site/lost';
import { adminError } from '@/utils/manage-error';

/** The site's error page (docs/tech/SITE.md "Error pages"). */
export function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return <Lost kind="broken" retry={retry} detail={adminError(error)} />;
}
