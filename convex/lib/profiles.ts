/** Our own profiles: the one place the handles are typed (site footer, Konto, the mails' footer, search's `sameAs`). */
export const SOCIALS = [
  { name: 'Instagram', url: 'https://www.instagram.com/mitda.de' },
  { name: 'TikTok', url: 'https://www.tiktok.com/@mitda.de' },
] as const;

/** Who runs mitda, for the legal texts (legalTexts.ts passes it on) and the press page: one place, so they can't disagree. */
export const OPERATOR = {
  name: 'Felix Kinze & Leon Trepesch GbR',
  partners: 'Felix Kinze und Leon Trepesch',
  editor: 'Felix Kinze',
  street: 'Eulitzstr. 1',
  city: '09112 Chemnitz',
  email: 'hallo@mitda.de',
  phone: '+49 1567 8692146',
  vatId: 'DE463435130',
  webHost: 'Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen', // website, error log
  dataHost: 'dashserv (Felix Gassan, Realtox Media, Talweg 4s, 21149 Hamburg)', // the live backend, serve.mitda.de
};
