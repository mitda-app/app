// What the vote page says beyond picking options (docs/tech/SHARING.md): a yes/no on one evening ("One evening, yes or
// no"), an evening that is past, the server's refusals, the planner's own link ("Manage link") and the mail offer's
// second try. Registered as the `ask` namespace in de.ts / en.ts.
export const de = {
  // One evening, yes or no. The headline is the vote's ("Samstag. Wer ist mitda?"), "Ich kann diesmal nicht" too.
  from: '%{name} fragt.',
  intro: 'Ein Abend, eine Antwort. Ganz ohne Konto.',
  introMine: 'Dein Abend. Schick den Link rum, dann siehst du hier, wer dabei ist.',
  in: 'Bin dabei',
  // Under "Bin dabei" while the yes-sayers are fewer than the deal's first tier (`size`).
  short: { one: 'Für %{size}+ fehlt noch einer.', other: 'Für %{size}+ fehlen noch %{count}.' },
  // What goes out with the link.
  shareTitle: 'Wer ist mitda? 🗳️',
  // The share sheet of such a plan.
  sheetTitle: 'Frag deine Leute.',
  // The evening is past: the page's headline and line (open plan), the line under a fixed one.
  overTitle: 'Schon vorbei.',
  over: 'Das war am %{date}. Abstimmen geht nicht mehr.',
  wasOn: 'Das war am %{date}.',
  // The server said no: one honest line each.
  refusedOver: 'Der Abend ist vorbei. Abstimmen geht nicht mehr.',
  full: 'Hier haben schon %{count} geantwortet. Mehr passen in einen Plan nicht rein.',
  offline: 'Kein Netz. Deine Antwort ist nicht angekommen.',
  badName: 'Der Name passt so nicht: 1 bis 30 Zeichen.',
  // The planner's own link: a planner without an account is only known by their browser.
  keyTitle: 'Dein eigener Link.',
  keyBody: 'Ohne Konto weiß nur dieser Browser, dass der Plan deiner ist. Mit deinem eigenen Link kannst du ihn auf einem anderen Gerät festmachen oder löschen. Er gilt einmal, und ein neuer Link beendet den alten. Gib ihn nicht weiter.',
  keyGet: 'Eigenen Link holen',
  keyShare: 'Mein Link zum Plan. Nur für mich.',
  keyError: 'Der Link ließ sich nicht holen. Versuch’s noch mal.',
  keyOk: 'Das ist wieder dein Plan.',
  keyBad: 'Dieser Link gilt nicht mehr: schon benutzt oder ersetzt. Hol dir einen neuen, wo der Plan noch deiner ist.',
  // Under "Check dein Postfach" in the mail offer.
  resend: 'Noch mal senden',
  resent: 'Ist noch mal raus.',
};

export const en: typeof de = {
  from: '%{name} is asking.',
  intro: 'One evening, one answer. No account needed.',
  introMine: 'Your evening. Send the link round and see here who’s in.',
  in: 'I’m in',
  short: { one: 'One more for %{size}+.', other: '%{count} more for %{size}+.' },
  shareTitle: 'Who’s in? 🗳️',
  sheetTitle: 'Ask your people.',
  overTitle: 'Already over.',
  over: 'That was on %{date}. Voting is closed.',
  wasOn: 'That was on %{date}.',
  refusedOver: 'The evening is over. Voting is closed.',
  full: '%{count} people have answered already. A plan doesn’t take more.',
  offline: 'No connection. Your answer didn’t get through.',
  badName: 'That name doesn’t fit: 1 to 30 characters.',
  keyTitle: 'Your own link.',
  keyBody: 'Without an account only this browser knows the plan is yours. With your own link you can fix or delete it on another device. It works once, and a new link ends the old one. Don’t pass it on.',
  keyGet: 'Get my own link',
  keyShare: 'My link to the plan. Just for me.',
  keyError: 'Couldn’t get the link. Try again.',
  keyOk: 'This is your plan again.',
  keyBad: 'This link no longer works: already used or replaced. Get a new one where the plan is still yours.',
  resend: 'Send again',
  resent: 'Sent again.',
};
