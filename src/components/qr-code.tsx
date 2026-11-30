import { Image } from 'expo-image';
import generator from 'qrcode-generator';
import { useMemo } from 'react';

import { iconSize, radius } from '@/constants/theme';

/**
 * A link as a QR code, for the step from a desktop to the phone (docs/tech/CONVERSION.md). Always dark on white with
 * its own quiet zone, in either colour scheme: that is what cameras read.
 * @use A link someone scans with a phone: on the web for desktops only (`/get`, the vote page's app card, `AppBanner`), in the app for the person next to you (the crew link sheet).
 * @not On a phone-width web page or for the viewer's own phone: there a button or link opens it (`Button` with `href`). Sharing a link (`ShareButton`).
 * @limit Always give it a `label`. Dark on white in both schemes: do not recolour it.
 */
export function QrCode({ value, label, size = iconSize.illustration * 1.5 }: { value: string; label: string; size?: number }) {
  const uri = useMemo(() => {
    const qr = generator(0, 'M');
    qr.addData(value);
    qr.make();
    return qr.createDataURL(8, 16);
  }, [value]);
  return <Image source={{ uri }} accessibilityLabel={label} contentFit="contain" style={{ width: size, height: size, alignSelf: 'center', borderRadius: radius.md }} />;
}
