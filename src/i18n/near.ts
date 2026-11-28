export const de = {
  // Distance label on cards and pages. "Home" variants: no location, measured from the home stop.
  walk: '%{min} Min. zu Fuß',
  km: '%{km} km',
  walkHome: '%{min} Min. von zu Hause',
  kmHome: '%{km} km von zu Hause',
  // On a big site (a festival ground): no walk left.
  here: 'Du bist da',

  // Entry points: the places section in Entdecken, the map's button.
  nearby: 'In der Nähe',
  locate: 'Meinen Standort zeigen',

  // After a "no" to the location question.
  denied: 'Dafür brauchen wir deinen Standort. Er bleibt auf deinem Handy.',
  settings: 'Einstellungen',

  // Located far from every place we have (another city).
  away: 'Hier gibt’s uns noch nicht. Wir arbeiten dran.',
};

export const en: typeof de = {
  walk: '%{min} min walk',
  km: '%{km} km',
  walkHome: '%{min} min from home',
  kmHome: '%{km} km from home',
  here: 'You’re there',

  nearby: 'Near me',
  locate: 'Show my location',

  denied: 'We need your location for that. It stays on your phone.',
  settings: 'Settings',

  away: 'We’re not here yet. We’re working on it.',
};
