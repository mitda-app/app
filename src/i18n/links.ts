// "Presse & Posts" (docs/tech/LINKS.md): link cards on event and place pages, the "Aus Chemnitz" rail, and editing.
export const de = {
  section: 'Presse & Posts',
  rail: 'Aus %{city}',
  // When the page gave no headline or caption
  untitled: { instagram: 'Post auf Instagram', tiktok: 'Video auf TikTok', web: 'Artikel' },
  platform: { instagram: 'Instagram', tiktok: 'TikTok', web: 'Web' },
  about: 'Zu %{name}',
  by: '%{source} auf %{platform}',
  open: 'Öffnen auf %{platform}',

  // Editing (dashboard)
  edit: {
    title: 'Presse & Posts',
    hint: 'Artikel, Instagram- oder TikTok-Posts über dich. Link einfügen, Titel und Bild holen wir selbst.',
    cityHint: 'Links über die Stadt. Was hier an ist, steht in Entdecken unter „Aus %{city}“ (60 Tage lang).',
    url: 'Link',
    urlPlaceholder: 'https://instagram.com/p/…',
    add: 'Hinzufügen',
    reading: 'Vorschau wird geladen …',
    customTitle: 'Eigener Titel',
    customTitleHint: 'Leer lassen für den Titel der Seite.',
    showImage: 'Bild zeigen',
    inFeed: 'In Entdecken zeigen',
    removeAsk: 'Link entfernen?',
    removed: 'Entfernt.',
    empty: 'Noch keine Links.',
    admin: 'Presse & Posts',
    adminHint: 'Alle Links der Stadt. Schalt an, was in Entdecken unter „Aus %{city}“ stehen soll.',
    error: {
      'bad link': 'Das ist kein Link, den wir öffnen können. Er muss mit https:// anfangen.',
      duplicate: 'Diesen Link gibt’s hier schon.',
      'too many': 'Mehr als 10 Links gehen nicht. Entfern erst einen.',
    },
  },
};

export const en: typeof de = {
  section: 'Press & posts',
  rail: 'From %{city}',
  untitled: { instagram: 'Post on Instagram', tiktok: 'Video on TikTok', web: 'Article' },
  platform: { instagram: 'Instagram', tiktok: 'TikTok', web: 'Web' },
  about: 'About %{name}',
  by: '%{source} on %{platform}',
  open: 'Open on %{platform}',
  edit: {
    title: 'Press & posts',
    hint: 'Articles, Instagram or TikTok posts about you. Paste a link, we fetch the title and picture.',
    cityHint: 'Links about the city. What is switched on shows in Discover under “From %{city}” (for 60 days).',
    url: 'Link',
    urlPlaceholder: 'https://instagram.com/p/…',
    add: 'Add',
    reading: 'Loading preview …',
    customTitle: 'Own title',
    customTitleHint: 'Leave empty to use the page’s title.',
    showImage: 'Show picture',
    inFeed: 'Show in Discover',
    removeAsk: 'Remove link?',
    removed: 'Removed.',
    empty: 'No links yet.',
    admin: 'Press & posts',
    adminHint: 'Every link in the city. Switch on what should show in Discover under “From %{city}”.',
    error: {
      'bad link': 'That’s not a link we can open. It has to start with https://.',
      duplicate: 'This link is already here.',
      'too many': 'No more than 10 links. Remove one first.',
    },
  },
};
