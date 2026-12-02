import { requireOptionalNativeModule } from 'expo';

// Native half of "In deine Story" (src/utils/share.ts `shareStory`). Null on web and in builds made before this module.
type StoryShareNative = {
  /** Instagram is installed and takes stories from other apps. */
  available(): Promise<boolean>;
  /** Hands the two downloaded PNGs (file URIs) to Instagram's story composer and puts `link` on the clipboard. False: it couldn't. */
  share(appId: string, background: string, sticker: string, link: string): Promise<boolean>;
};

export const StoryShare = requireOptionalNativeModule<StoryShareNative>('StoryShare');
