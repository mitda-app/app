'use node';
// A DMARC report's file: XML, gzipped or in a zip. Node only (convex/dmarcNode.ts). What a stranger sends stays small.
import { gunzipSync, inflateRawSync } from 'node:zlib';

const limit = { maxOutputLength: 5 * 1024 * 1024 };

/** The text inside; throws for a broken file or one that unpacks to more than 5 MB. Of a zip, its first file. */
export function unpack(file: Uint8Array): string {
  const b = Buffer.from(file);
  if (b[0] === 0x1f && b[1] === 0x8b) return gunzipSync(b, limit).toString('utf8');
  if (b.length < 22 || b.readUInt32LE(0) !== 0x04034b50) return b.toString('utf8');
  // The sizes stand safely only in the list at the end (a streamed zip leaves them out in front).
  const end = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) throw new Error('bad zip');
  const entry = b.readUInt32LE(end + 16);
  if (b.readUInt32LE(entry) !== 0x02014b50) throw new Error('bad zip');
  const [method, size, at] = [b.readUInt16LE(entry + 10), b.readUInt32LE(entry + 20), b.readUInt32LE(entry + 42)];
  const start = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28);
  const data = b.subarray(start, start + size);
  if (method === 0) return data.toString('utf8');
  if (method !== 8) throw new Error('bad zip');
  return inflateRawSync(data, limit).toString('utf8');
}
