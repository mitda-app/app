// Live surfaces (Heimweg, `round` for a round on the night, `deal` for a secured deal): iOS Live Activity and the Android ongoing notification (src/live/heimweg.*).
// The Live Activity can't read i18n at runtime, so src/live bakes these strings into its layout on start.
export const de = {
  name: 'Heimweg',
  leaveIn: 'Los in',
  leaveNow: 'Jetzt los',
  departsIn: 'Fährt in',
  departure: 'Abfahrt',
  // "23:35 ab Bf Mitte"
  from: 'ab',
  walk: '%{min} Min. zu Fuß',
  // "4 Min. bis Brauerei Reichenbrand"
  walkTo: '%{min} Min. bis %{stop}',
  live: 'Echtzeit',
  // The night's last connection: said only when it is.
  final: 'Letzte heute',
  changed: 'Neue Verbindung',
  gone: 'Heute nichts mehr',
  firstMorning: 'Erste Verbindung morgen',
  taxi: 'Taxi und Fußweg: antippen',
  // The ending, after the departure.
  arrive: 'Komm gut heim.',

  // Android only: notification titles and the channel in the system settings.
  changedTitle: 'Neue Verbindung: %{dep}',
  leaveNowTitle: 'Jetzt los: %{dep}',
  channel: 'Heimweg',

  // A round on the night (src/live/round-*): Live Activity "Runde" and the Android notification.
  round: {
    name: 'Runde',
    meetIn: 'Treffen in',
    meetNow: 'Treffpunkt jetzt',
    entrance: 'Am Eingang',
    bar: 'Drinnen',
    preDrink: 'Vorglühen',
    // "3 von 5 da"
    hereOf: '%{n} von %{total} da',
    allHere: 'Alle da.',
    onWay: '%{name} ist unterwegs',
    here: '%{name} ist da',
    late: '%{name} kommt 10 Min. später',
    where: '%{name} fragt: Wo seid ihr?',
    cantMake: '%{name} schafft’s nicht',
    home: '%{name} ist daheim',
    // Android only: "Treffpunkt jetzt · Am Eingang", and the channel in the system settings.
    meetNowTitle: 'Treffpunkt jetzt · %{spot}',
    channel: 'Runden',
  },

  // A secured deal (src/live/deal-*): Live Activity "Deal" and the Android notification. Never the live code or the sign.
  deal: {
    // The title when the Place has no name any more.
    name: 'Dein Deal',
    secured: 'Gesichert',
    // Before the countdown: "noch 12:03"
    left: 'noch',
    // "Aktiviert 21:14"
    activated: 'Aktiviert',
    activate: 'Am Tresen aktivieren',
    checkId: 'Ausweis checken',
    show: 'Am Tresen: antippen und zeigen.',
    showSay: 'Am Tresen zeigen.',
    done: 'Eingelöst.',
    expired: 'Abgelaufen.',
    trial: 'Probelauf',
    // Android only: the channel in the system settings.
    channel: 'Deals',
  },
};

export const en: typeof de = {
  name: 'Way home',
  leaveIn: 'Leave in',
  leaveNow: 'Leave now',
  departsIn: 'Departs in',
  departure: 'Departs',
  from: 'from',
  walk: '%{min} min walk',
  walkTo: '%{min} min to %{stop}',
  live: 'Live',
  final: 'Last one tonight',
  changed: 'New connection',
  gone: 'Nothing more tonight',
  firstMorning: 'First connection tomorrow',
  taxi: 'Taxi and walking: tap',
  arrive: 'Get home safe.',

  changedTitle: 'New connection: %{dep}',
  leaveNowTitle: 'Leave now: %{dep}',
  channel: 'Way home',

  round: {
    name: 'Round',
    meetIn: 'Meet in',
    meetNow: 'Meet now',
    entrance: 'At the entrance',
    bar: 'Inside',
    preDrink: 'Pre-drinks',
    hereOf: '%{n} of %{total} here',
    allHere: 'Everyone’s here.',
    onWay: '%{name} is on the way',
    here: '%{name} is here',
    late: '%{name} is 10 min late',
    where: '%{name} asks: where are you?',
    cantMake: '%{name} can’t make it',
    home: '%{name} is home',
    meetNowTitle: 'Meet now · %{spot}',
    channel: 'Rounds',
  },

  deal: {
    name: 'Your deal',
    secured: 'Secured',
    left: 'ends in',
    activated: 'Activated',
    activate: 'Activate at the bar',
    checkId: 'Check ID',
    show: 'At the bar: tap and show.',
    showSay: 'Show it at the bar.',
    done: 'Redeemed.',
    expired: 'Expired.',
    trial: 'Trial',
    channel: 'Deals',
  },
};
