import { BrandMark } from '@/components/brand-mark';
import { Touchable } from '@/components/touchable';
import { markSize, space } from '@/constants/theme';

/** The web pages' wordmark (they have no app header): it leads home. `spaced` when it heads a title. */
export function WebHomeMark({ scheme, spaced }: { /** The flamingo poster is always light. */ scheme?: 'light'; spaced?: boolean }) {
  return (
    <Touchable accessibilityRole="link" accessibilityLabel="mitda" href="/" style={{ alignSelf: 'flex-start', marginBottom: spaced ? space.lg : undefined }}>
      <BrandMark kind="wordmark" size={markSize.wordmark} scheme={scheme} />
    </Touchable>
  );
}
