// Sends suggested wording for the legal texts to the admin's editor (docs/tech/LEGAL.md "Suggestions"). Nothing goes
// online: the admin takes it over, reads it and publishes it. The backend refuses one that doesn't fit the newest text.
//   node --env-file=.env.local scripts/legal-propose.mjs [file.json]      send; default scripts/legal-proposals.json
//   node --env-file=.env.local scripts/legal-propose.mjs --withdraw <doc> "<title>"
// File: [{ doc, title, why, edits: [{ from, to }] }]. The same title again replaces it. Needs CONVEX_SELF_HOSTED_URL and _ADMIN_KEY.
import { readFileSync } from 'node:fs';

import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';

const url = process.env.CONVEX_SELF_HOSTED_URL;
const key = process.env.CONVEX_SELF_HOSTED_ADMIN_KEY;
if (!url || !key) {
  console.error('CONVEX_SELF_HOSTED_URL and CONVEX_SELF_HOSTED_ADMIN_KEY must be set (node --env-file=.env.local …)');
  process.exit(1);
}
const convex = new ConvexHttpClient(url);
convex.setAdminAuth(key);
// Internal functions: only the admin key reaches them.
const run = (name, args) => convex.mutation(makeFunctionReference(name), args);

const [first, ...rest] = process.argv.slice(2);
if (first === '--withdraw') {
  const [doc, title] = rest;
  await run('legal:withdraw', { doc, title });
  console.log(`withdrawn: ${doc} „${title}“`);
} else {
  let failed = false;
  for (const p of JSON.parse(readFileSync(first ?? 'scripts/legal-proposals.json', 'utf8'))) {
    try {
      await run('legal:propose', p);
      console.log(`sent: ${p.doc} „${p.title}“`);
    } catch (e) {
      failed = true;
      console.error(`refused: ${p.doc} „${p.title}“: ${e.data ?? e.message}`);
    }
  }
  process.exit(failed ? 1 : 0);
}
