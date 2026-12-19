// Our own update server (docs/tech/RELEASE.md §3): builds ask GET /updates (convex/http.ts), scripts/publish-update.mjs
// fills it. Everything here is internal: only the admin key publishes.
import { ConvexError, v } from 'convex/values';

import { internalMutation, internalQuery } from './_generated/server';
import { buildManifest } from './lib/updates';

const assetV = v.object({ hash: v.string(), key: v.string(), contentType: v.string(), fileExtension: v.optional(v.string()) });
const platformV = v.union(v.literal('ios'), v.literal('android'));

/** The newest update for one build, or undefined. */
export const newest = internalQuery({
  args: { channel: v.string(), platform: v.string(), runtimeVersion: v.string() },
  handler: async (ctx, target) => {
    const row = await ctx.db
      .query('appUpdates')
      .withIndex('by_target', (q) => q.eq('channel', target.channel).eq('platform', target.platform).eq('runtimeVersion', target.runtimeVersion))
      .order('desc')
      .first();
    return row ? { manifest: row.manifest, createdAt: row._creationTime } : undefined;
  },
});

/** The hashes the server has no file for yet: only those get uploaded. */
export const missing = internalQuery({
  args: { hashes: v.array(v.string()) },
  handler: async (ctx, { hashes }) => {
    const found = await Promise.all(hashes.map((hash) => ctx.db.query('appUpdateFiles').withIndex('by_hash', (q) => q.eq('hash', hash)).first()));
    return hashes.filter((_, i) => !found[i]);
  },
});

export const uploadUrl = internalMutation({ args: {}, handler: (ctx) => ctx.storage.generateUploadUrl() });

export const addFile = internalMutation({
  args: { hash: v.string(), storageId: v.id('_storage') },
  handler: async (ctx, { hash, storageId }) => {
    if (await ctx.db.query('appUpdateFiles').withIndex('by_hash', (q) => q.eq('hash', hash)).first()) return await ctx.storage.delete(storageId);
    await ctx.db.insert('appUpdateFiles', { hash, storageId });
  },
});

export const publish = internalMutation({
  args: {
    id: v.string(),
    channel: v.string(),
    platform: platformV,
    runtimeVersion: v.string(),
    message: v.string(),
    launchAsset: assetV,
    assets: v.array(assetV),
    expoClient: v.any(),
  },
  handler: async (ctx, { channel, platform, runtimeVersion, message, ...u }) => {
    const urls = new Map<string, string>();
    for (const { hash } of [u.launchAsset, ...u.assets]) {
      const file = await ctx.db.query('appUpdateFiles').withIndex('by_hash', (q) => q.eq('hash', hash)).first();
      const url = file && (await ctx.storage.getUrl(file.storageId));
      if (!url) throw new ConvexError(`file ${hash} was never uploaded`);
      urls.set(hash, url);
    }
    const manifest = buildManifest({ ...u, runtimeVersion, createdAt: Date.now(), urlOf: (hash) => urls.get(hash)! });
    await ctx.db.insert('appUpdates', { channel, platform, runtimeVersion, message, manifest: JSON.stringify(manifest) });
  },
});

/**
 * Takes back the newest update of a channel and platform: the one before it goes out again under a new id (a build only
 * takes an update newer than what it runs), or, with none before it, builds go back to their own bundle.
 */
export const rollback = internalMutation({
  args: { id: v.string(), channel: v.string(), platform: platformV },
  handler: async (ctx, { id, channel, platform }) => {
    const bad = await ctx.db
      .query('appUpdates')
      .withIndex('by_channel', (q) => q.eq('channel', channel).eq('platform', platform))
      .order('desc')
      .first();
    if (!bad?.manifest) throw new ConvexError('nothing to roll back');
    // A copy stands for its original: rolling it back takes back both, so a second roll-back goes further back.
    for (const x of [bad._id, bad.copyOf]) if (x) await ctx.db.patch(x, { rolledBack: true });
    const before = await ctx.db
      .query('appUpdates')
      .withIndex('by_target', (q) => q.eq('channel', channel).eq('platform', platform).eq('runtimeVersion', bad.runtimeVersion).lt('_creationTime', bad._creationTime))
      .order('desc')
      .filter((q) => q.neq(q.field('rolledBack'), true))
      .first();
    const manifest = before?.manifest ? JSON.stringify({ ...JSON.parse(before.manifest), id, createdAt: new Date().toISOString() }) : null;
    const copyOf = before?.manifest ? (before.copyOf ?? before._id) : undefined;
    await ctx.db.insert('appUpdates', { channel, platform, runtimeVersion: bad.runtimeVersion, manifest, message: `roll-back of: ${bad.message}`, copyOf });
    return manifest ? `back to: ${before!.message}` : 'back to the bundle inside the build';
  },
});
