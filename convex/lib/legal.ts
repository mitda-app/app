// Reads of the legal texts' versions (`legalTexts`; docs/tech/LEGAL.md "Changing a text"). The first of each text is in the code.
import type { QueryCtx } from '../_generated/server';
import { FIRST_GISTS, type Gist } from './legalGist';
import { FIRST_TEXTS } from './legalTexts';
import { FIRST, neverOnline, textOf, type LegalDoc, type LegalVersion } from './terms';

type Text = LegalVersion & Gist & { text: string };
const first = (doc: LegalDoc): Text => ({ ...FIRST, ...FIRST_GISTS[doc], text: textOf(FIRST_TEXTS[doc]) });
const published = (ctx: QueryCtx, doc: LegalDoc) =>
  ctx.db
    .query('legalTexts')
    .withIndex('by_doc', (q) => q.eq('doc', doc).eq('status', 'published'))
    .order('desc');

/** The newest version: what the page shows, and what a yes is given to. For a text that is not online yet (`neverOnline`) what the editor starts from. */
export const newestText = async (ctx: QueryCtx, doc: LegalDoc): Promise<Text> => (await published(ctx, doc).first()) ?? first(doc);

/** Every version ever online, newest first. shortcut: the newest 100 with their texts; keep the texts apart when a list gets near that. */
export const publishedOf = async (ctx: QueryCtx, doc: LegalDoc): Promise<Text[]> => [...(await published(ctx, doc).take(100)), ...(neverOnline(doc, FIRST.version) ? [] : [first(doc)])];
