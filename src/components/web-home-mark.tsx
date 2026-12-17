import { useLinkFrame } from '@/components/link-frame';
import { Touchable } from '@/components/touchable';
import { HelloWordmark } from '@/components/waving-wordmark';
import { markSize, space } from '@/constants/theme';

/**
 * The web pages' wordmark (they have no app header): it leads home, and waves hello on the first page of a visit and under the pointer. `spaced` when it heads a title.
 * @use The eyebrow of a page that is opened from a shared link (PLATFORMS.md "Web rules"): vote, list, evening, round, team invite, crew link. Their whole-screen states get it from `ScreenMessage link` and `DetailMissing`.
 * @not A page with the app bar. Public site pages (`SiteNav`). A logo that is not a link (`BrandMark`). A row of its own above the title.
 * @limit Web only: in the app it renders nothing, the screens have their bar. Nothing either on a page opened cold from a link: its top (`LinkTop`) has the wordmark. `scheme="light"` on the flamingo poster.
 */
export function WebHomeMark({ scheme, spaced }: { /** The flamingo poster is always light. */ scheme?: 'light'; spaced?: boolean }) {
  const framed = useLinkFrame();
  if (process.env.EXPO_OS !== 'web' || framed) return null;
  return (
    <Touchable accessibilityRole="link" accessibilityLabel="mitda" href="/" style={{ alignSelf: 'flex-start', marginBottom: spaced ? space.lg : undefined }}>
      <HelloWordmark size={markSize.wordmark} scheme={scheme} />
    </Touchable>
  );
}
