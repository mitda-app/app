// Owner: accounts. Konto → "Anmeldung": how you are signed in, and adding another way in (docs/tech/AUTH.md "Linking").
export const de = {
  row: 'Anmeldung',
  // The row's value with more than one way in.
  count: '%{count} Wege',
  body: 'So kommst du in dieses Konto.',
  email: 'E-Mail',
  apple: 'Apple',
  google: 'Google',
  // Apple's "E-Mail-Adresse verbergen": we only hold a forwarding address, which tells its owner nothing.
  hidden: 'E-Mail-Adresse verborgen',
  noAddress: 'Ohne E-Mail-Adresse',
  // Signed in before the app kept this: the next sign-in fills it.
  unknown: 'Womit du angemeldet bist, steht hier nach deiner nächsten Anmeldung.',
  add: 'Weitere Anmeldung hinzufügen',
  addHint: 'Damit kommst du dann auch in dieses Konto, zum Beispiel auf einem anderen Handy.',
  taken: 'Diese Anmeldung gehört schon zu einem anderen Konto. Beide bleiben getrennt. Willst du sie hier nutzen, lösch zuerst das andere Konto.',
};

export const en: typeof de = {
  row: 'Sign-in',
  count: '%{count} ways',
  body: 'How you get into this account.',
  email: 'Email',
  apple: 'Apple',
  google: 'Google',
  hidden: 'Email address hidden',
  noAddress: 'No email address',
  unknown: 'How you are signed in shows here after your next sign-in.',
  add: 'Add another sign-in',
  addHint: 'It will then get you into this account too, on another phone for example.',
  taken: 'This sign-in already belongs to another account. Both stay separate. To use it here, delete the other account first.',
};
