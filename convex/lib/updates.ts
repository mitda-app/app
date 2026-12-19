// Our own update server speaks the expo-updates protocol v1 (docs/tech/RELEASE.md §3). Pure parts, so node:test runs them.

export type UpdateAsset = { hash: string; key: string; contentType: string; fileExtension?: string };

/** The manifest a build downloads: its JS bundle (`launchAsset`) and every asset, each with the URL it is fetched from. */
export function buildManifest(u: {
  id: string;
  createdAt: number;
  runtimeVersion: string;
  launchAsset: UpdateAsset;
  assets: UpdateAsset[];
  expoClient: unknown;
  urlOf: (hash: string) => string;
}) {
  const withUrl = (a: UpdateAsset) => ({ ...a, url: u.urlOf(a.hash) });
  return {
    id: u.id,
    createdAt: new Date(u.createdAt).toISOString(),
    runtimeVersion: u.runtimeVersion,
    launchAsset: withUrl(u.launchAsset),
    assets: u.assets.map(withUrl),
    metadata: {},
    // Constants.expoConfig inside the update reads this.
    extra: { expoClient: u.expoClient },
  };
}

const BOUNDARY = 'mitda-update';

/**
 * The answer to a build's check. `manifest`: the newest update for its channel, platform and native code; `undefined`
 * there is none (204, keep what you run); `null` the newest is a roll-back: a build running a downloaded update goes
 * back to its own bundle, one already on it hears "nothing new".
 */
export function updateResponse(newest: { manifest: string | null; createdAt: number } | undefined, current: string, embedded: string) {
  const headers: Record<string, string> = { 'expo-protocol-version': '1', 'expo-sfv-version': '0', 'cache-control': 'private, max-age=0' };
  const backToEmbedded = newest?.manifest === null && current !== '' && current !== embedded;
  if (!newest || (newest.manifest === null && !backToEmbedded)) return { status: 204, headers, body: null };
  const [name, json] = newest.manifest !== null ? ['manifest', newest.manifest] : ['directive', JSON.stringify({ type: 'rollBackToEmbedded', parameters: { commitTime: new Date(newest.createdAt).toISOString() } })];
  const body = `--${BOUNDARY}\r\ncontent-type: application/json; charset=utf-8\r\ncontent-disposition: form-data; name="${name}"\r\n\r\n${json}\r\n--${BOUNDARY}--\r\n`;
  return { status: 200, headers: { ...headers, 'content-type': `multipart/mixed; boundary=${BOUNDARY}` }, body };
}
