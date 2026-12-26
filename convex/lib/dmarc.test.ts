import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync, gzipSync } from 'node:zlib';

import { readReport, standing } from './dmarc.ts';
import { DAY } from './time.ts';
import { unpack } from './unpack.ts';

const record = (ip: string, count: number, dkim: string, spf: string) =>
  `<record><row><source_ip>${ip}</source_ip><count>${count}</count><policy_evaluated><disposition>none</disposition><dkim>${dkim}</dkim><spf>${spf}</spf></policy_evaluated></row><auth_results><spf><domain>x.de</domain><result>pass</result></spf></auth_results></record>`;
const xml = `<?xml version="1.0"?><feedback><report_metadata><org_name>google.com</org_name><report_id>42</report_id><date_range><begin>1798156800</begin><end>1798243199</end></date_range></report_metadata><policy_published><domain>Mitda.de</domain><adkim>r</adkim><p>none</p><sp>none</sp><pct>100</pct></policy_published>${record('1.1.1.1', 5, 'pass', 'fail')}${record('1.1.1.1', 2, 'fail', 'pass')}${record('6.6.6.6', 3, 'fail', 'fail')}</feedback>`;

/** A zip with one file, as a provider sends it. */
function zip(text: string) {
  const [data, name] = [deflateRawSync(text), Buffer.from('r.xml')];
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(name.length, 26); // no size here: streamed
  const entry = Buffer.alloc(46);
  entry.writeUInt32LE(0x02014b50, 0);
  entry.writeUInt16LE(8, 10);
  entry.writeUInt32LE(data.length, 20);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt32LE(30 + name.length + data.length, 16);
  return Buffer.concat([local, name, data, entry, end]);
}

test('a report: plain, gzipped, zipped', () => {
  for (const file of [Buffer.from(xml), gzipSync(xml), zip(xml)]) {
    const r = readReport(unpack(file))!;
    assert.deepEqual([r.org, r.reportId, r.domain, r.policy, r.from], ['google.com', '42', 'mitda.de', 'none', 1798156800000]);
    // Either way of proving it counts; the server's own SPF result for another domain does not.
    assert.deepEqual(r.sources, [{ ip: '1.1.1.1', count: 7, ok: true }, { ip: '6.6.6.6', count: 3, ok: false }]);
  }
});

test('anything else is no report', () => {
  assert.equal(readReport('<html>hi</html>'), null);
  assert.equal(readReport(''), null);
  assert.throws(() => unpack(gzipSync(Buffer.alloc(6 * 1024 * 1024)))); // unpacks to more than we take
  assert.throws(() => unpack(Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), Buffer.alloc(40)])));
});

test('the next step waits for two weeks, enough mails, and nearly all of them ours', () => {
  const day = (n: number, ok: number, bad = 0, policy = 'none') => ({ policy, from: n * DAY, to: (n + 1) * DAY, sources: [{ ip: '1', count: ok, ok: true }, ...(bad ? [{ ip: '6', count: bad, ok: false }] : [])] });
  const days = (count: number, make: (n: number) => ReturnType<typeof day>) => Array.from({ length: count }, (_, n) => make(n));
  assert.equal(standing([]).state, 'none');
  assert.equal(standing(days(13, (n) => day(n, 5))).state, 'wait');
  assert.equal(standing(days(14, (n) => day(n, 1))).state, 'wait'); // 14 mails say little
  assert.deepEqual([standing(days(14, (n) => day(n, 5))).state, standing(days(14, (n) => day(n, 5))).next], ['raise', 'quarantine']);
  const bad = standing(days(20, (n) => day(n, 5, 1)));
  assert.deepEqual([bad.state, bad.failing], ['check', [{ ip: '6', count: 20 }]]);
  // Just raised: the new policy's own two weeks count.
  assert.equal(standing([...days(20, (n) => day(n, 5)), day(20, 5, 0, 'quarantine')]).state, 'wait');
  assert.equal(standing([day(0, 50, 0, 'reject')]).state, 'done');
});
