// A site picture that is in the server's HTML: expo-image only draws after hydration, so crawlers and link scrapers got
// no <img>, no alt and no size. On the web this is a plain <img> with width, height and alt; native keeps expo-image.
import { Asset } from 'expo-asset';
import { Image } from 'expo-image';
import { createElement } from 'react';
import type { ImageSourcePropType, ViewStyle } from 'react-native';

/** `size`: the file's own pixels (the browser reserves the room from them). `top`: above the fold, fetched first. */
export function SiteImg({ source, alt, size, top, style }: { source: ImageSourcePropType; alt: string; size: [number, number]; top?: boolean; style?: ViewStyle & { objectPosition?: string } }) {
  if (process.env.EXPO_OS !== 'web') return <Image source={source as number} accessibilityLabel={alt} contentFit="cover" style={style as object} />;
  const { aspectRatio, borderRadius, ...rest } = (style ?? {}) as Record<string, unknown>;
  return createElement('img', {
    // react-native-web's Image has no `resolveAssetSource`; expo-asset resolves a bundled file on the server and in the browser.
    src: typeof source === 'number' ? Asset.fromModule(source).uri : (source as { uri?: string }).uri,
    alt,
    width: size[0],
    height: size[1],
    fetchPriority: top ? 'high' : undefined,
    loading: top ? undefined : 'lazy',
    decoding: 'async',
    // height auto: the `height` attribute would otherwise set it, and `cover` would crop a zoomed middle out of the picture.
    style: { display: 'block', width: '100%', height: 'auto', objectFit: 'cover', aspectRatio, borderRadius, ...rest },
  });
}
