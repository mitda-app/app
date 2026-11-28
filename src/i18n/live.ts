// Heimweg live surface: iOS Live Activity and the Android ongoing notification (src/live/heimweg.*).
// The Live Activity can't read i18n at runtime, so src/live bakes these strings into its layout on start.
export const de = {
  name: 'Heimweg',
  leaveIn: 'Los in',
  leaveNow: 'Jetzt los',
  departsIn: 'Fährt in',
  // "23:35 ab Bf Mitte"
  from: 'ab',
  walk: '%{min} Min. zu Fuß',
  live: 'Echtzeit',
  changed: 'Neue Verbindung',
  gone: 'Heute nichts mehr',
  firstMorning: 'Erste Verbindung morgen',

  // Android only: notification titles and the channel in the system settings.
  changedTitle: 'Neue Verbindung: %{dep}',
  leaveNowTitle: 'Jetzt los: %{dep}',
  channel: 'Heimweg',
};

export const en: typeof de = {
  name: 'Way home',
  leaveIn: 'Leave in',
  leaveNow: 'Leave now',
  departsIn: 'Departs in',
  from: 'from',
  walk: '%{min} min walk',
  live: 'Live',
  changed: 'New connection',
  gone: 'Nothing more tonight',
  firstMorning: 'First connection tomorrow',

  changedTitle: 'New connection: %{dep}',
  leaveNowTitle: 'Leave now: %{dep}',
  channel: 'Way home',
};
