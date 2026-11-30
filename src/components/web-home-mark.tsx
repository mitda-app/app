import { BrandMark } from '@/components/brand-mark';
import { Touchable } from '@/components/touchable';
import { markSize, space } from '@/constants/theme';

/**
 * The web pages' wordmark (they have no app header): it leads home. `spaced` when it heads a title.
 * @use The top of a web page that is opened from a link and has no app header: the vote page, a shared list, a shared evening.
 * @not In the native app: its screens have their bar. Public site pages (`SiteNav`). A logo that is not a link (`BrandMark`).
 * @limit Web only: callers render it on web alone. `scheme="light"` on the flamingo poster.
 */
export function WebHomeMark({ scheme, spaced }: { /** The flamingo poster is always light. */ scheme?: 'light'; spaced?: boolean }) {
  return (
    <Touchable accessibilityRole="link" accessibilityLabel="mitda" href="/" style={{ alignSelf: 'flex-start', marginBottom: spaced ? space.lg : undefined }}>
      <BrandMark kind="wordmark" size={markSize.wordmark} scheme={scheme} />
    </Touchable>
  );
}
