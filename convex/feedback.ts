// "Feedback an uns" in Konto (since 1.47): a few typed lines from the app to our own inbox.
import { ConvexError, v } from 'convex/values';

import { mutation } from './_generated/server';
import { authUserId } from './lib/access';
import { mailOf } from './lib/address';
import { FEEDBACK_KINDS, FEEDBACK_MAX, type FeedbackKind } from './lib/feedback';
import { CONTACT } from './lib/mail';
import { hit } from './lib/rateLimit';
import { mailTo } from './lib/send';
import { DAY } from './lib/time';
import { isToken } from './lib/token';

const LABEL: Record<FeedbackKind, string> = { missing: 'Fehlt was', annoying: 'Nervt was', love: 'Feier ich', wrong: 'Stimmt was nicht' };

/**
 * Sends the text to our contact address as a plain mail; nothing is stored. An account's address goes along as the
 * reply-to, so answering the mail answers the person; a guest's feedback has none. Limited per sender (account, else
 * device) and for everyone together, so it can never use up the day's mails (docs/tech/MAIL.md): past either limit it
 * throws 'rate limited' and the sheet offers the mail address instead.
 * shortcut: a mail, not an entry in the admin inbox; move it there once two of us can no longer share one mailbox.
 */
export const send = mutation({
  args: {
    kind: v.union(...FEEDBACK_KINDS.map((k) => v.literal(k))),
    text: v.string(),
    version: v.string(),
    platform: v.string(),
    guestToken: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const text = args.text.trim();
    if (!text || text.length > FEEDBACK_MAX) throw new ConvexError('bad text');
    const userId = await authUserId(ctx);
    const sender = userId ?? (args.guestToken && isToken(args.guestToken) ? args.guestToken : null);
    if (!sender) throw new ConvexError('bad guest token');
    await hit(ctx, `feedback:${sender}`, 5, DAY);
    await hit(ctx, 'feedback:all', 20, DAY);
    const from = userId ? await mailOf(ctx, userId) : null;
    const meta = `${args.version.slice(0, 20)} · ${args.platform.slice(0, 20)} · ${userId ? `Konto ${userId}` : 'Gast'}`;
    await mailTo(
      ctx,
      'feedback',
      CONTACT,
      `Feedback: ${LABEL[args.kind]}`,
      { plain: true, preheader: text.slice(0, 90), title: `${LABEL[args.kind]}.`, lines: [...text.split(/\n+/), meta], footer: '' },
      2000,
      from ? { replyTo: from } : {},
    );
    return null;
  },
});
