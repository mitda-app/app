// The Android beta APK on /hallo/testflight lives in file storage (EXPO_PUBLIC_ANDROID_APK_URL). Admin key only, from the
// CLI: `npx convex run betaApk:uploadUrl`, POST the file there with Content-Type application/vnd.android.package-archive,
// then `npx convex run betaApk:url '{"storageId":"…"}'` gives the public URL.
import { v } from 'convex/values';

import { internalMutation, internalQuery } from './_generated/server';

export const uploadUrl = internalMutation({ args: {}, handler: (ctx) => ctx.storage.generateUploadUrl() });

export const url = internalQuery({ args: { storageId: v.id('_storage') }, handler: (ctx, { storageId }) => ctx.storage.getUrl(storageId) });
