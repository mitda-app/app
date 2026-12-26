// A brand asks for a campaign on /for-brands (docs/tech/ADMIN.md "Inbox"). No account and no table of its own: it waits
// in the inbox's `mail` lane like a mail we have to file, and "Antworten" there opens the sender's conversation.
import { v } from 'convex/values';

import { mutation } from './_generated/server';
import { FORM_MAIL } from './inbound';
import { hasLink } from './lib/description';
import { enquiryReceivedMail } from './lib/mail';
import { text } from './lib/manage';
import { mailTo } from './lib/send';
import { newToken } from './lib/thread';
import { detailArgs, detailsOf, publicSender } from './requests';

const GIVE = { drink: 'ein Getränk', food: 'etwas zu essen', goodie: 'ein Goodie' };

/** `website` is the honeypot, answered as if it worked, as on the other public forms (`publicSender`). */
export const brand = mutation({
  args: {
    email: v.string(),
    brand: v.string(),
    give: v.union(v.literal('drink'), v.literal('food'), v.literal('goodie')),
    ...detailArgs,
    website: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const name = text(args.brand, 0, 60, 'bad brand');
    const { name: who, phone, note } = detailsOf(args);
    const sender = await publicSender(ctx, 'enquiry', args);
    if (!sender) return null;
    await ctx.db.insert('inboundMail', {
      emailId: `${FORM_MAIL}${newToken()}`,
      status: 'unmatched',
      reason: 'brand enquiry',
      from: sender,
      to: ['mitda.de/for-brands'],
      subject: name ? `Kampagne: ${name}` : 'Kampagne',
      text: [
        'Anfrage über mitda.de/for-brands.',
        '',
        `Marke: ${name || 'nicht angegeben'}`,
        `Will der Runde ausgeben: ${GIVE[args.give]}`,
        ...(who ? [`Name: ${who}`] : []),
        ...(phone ? [`Telefon: ${phone}`] : []),
        ...(note ? ['', note] : []),
      ].join('\n'),
    });
    const receipt = enquiryReceivedMail(hasLink(name) ? '' : name); // the address is anyone's: no links of the sender's in our mail
    await mailTo(ctx, 'receipt', sender, receipt.subject, receipt.mail, 2000, { standIn: true });
    return null;
  },
});
