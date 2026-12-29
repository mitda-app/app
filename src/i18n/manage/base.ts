// The part of `manage` that is read outside the manage area: by guest pages, by the root layout and by the parts both sides
// share (form, manage-error, format). It is in every page's bundle; the rest (./index.ts) comes with the manage area
// (../manage-texts.tsx). manage.test.ts fails when a guest page reads a text that is not in here.
import * as error from './error.ts';
import * as suggest from './suggest.ts';
import * as team from './team.ts';

export const de = {
  error: error.de,
  suggest: suggest.de,
  team: team.de,
  announce: { art: 'Bild', countdown: 'Countdown', text: 'Text' },
  content: { previewShow: 'Vorschau', previewHide: 'Ausblenden', leaveConfirm: 'Änderungen verwerfen?' },
  requests: { claimLink: 'Das ist mein Place', claimPending: 'Anfrage läuft', claimManage: 'Place verwalten' },
  flags: { title: 'Schalter' },
  shell: {
    title: 'Mein Place',
    accountJoin: 'Deinen Place eintragen',
    accountJoinHint: 'Für Bars, Clubs und alle, die Events machen',
    errorTitle: 'Das hat nicht geklappt.',
    ago: { now: 'gerade eben', minutes: 'vor %{count} Min.', hours: 'vor %{count} Std.', yesterday: 'gestern', days: 'vor %{count} Tagen' },
    // The state of an entry (`reviewBadge`); `live`: in a venue’s own lists.
    state: { pending: 'Schauen wir an', rejected: 'Bitte ändern', draft: 'Entwurf', paused: 'Pausiert', cancelled: 'Abgesagt', hidden: 'Ausgeblendet', live: 'Live' },
    scheduled: 'Live ab %{date}',
    saving: 'Wird gespeichert …',
    pick: 'Wählen',
    badMoney: 'Trag einen Betrag ein, z. B. 12,50.',
    badImage: {
      badType: 'Das Format geht nicht. Nimm JPG, PNG oder WebP.',
      tooBig: 'Das Bild ist größer als 5 MB.',
      tooSmall: 'Das Bild ist zu klein. Die kurze Seite braucht mindestens 400 Pixel.',
    },
  },
};

export const en: typeof de = {
  error: error.en,
  suggest: suggest.en,
  team: team.en,
  announce: { art: 'Picture', countdown: 'Countdown', text: 'Text' },
  content: { previewShow: 'Preview', previewHide: 'Hide', leaveConfirm: 'Discard your changes?' },
  requests: { claimLink: 'This is my Place', claimPending: 'Request in review', claimManage: 'Manage Place' },
  flags: { title: 'Switches' },
  shell: {
    title: 'My Place',
    accountJoin: 'Add your Place',
    accountJoinHint: 'For bars, clubs and organisers',
    errorTitle: 'That didn’t work',
    ago: { now: 'just now', minutes: '%{count} min ago', hours: '%{count} h ago', yesterday: 'yesterday', days: '%{count} days ago' },
    state: { pending: 'We’re looking', rejected: 'Please change', draft: 'Draft', paused: 'Paused', cancelled: 'Cancelled', hidden: 'Hidden', live: 'Live' },
    scheduled: 'Live from %{date}',
    saving: 'Saving …',
    pick: 'Choose',
    badMoney: 'Please enter an amount, e.g. 12.50.',
    badImage: {
      badType: 'That format doesn’t work. Use JPG, PNG or WebP.',
      tooBig: 'The picture is larger than 5 MB.',
      tooSmall: 'The picture is too small. Its short side needs at least 400 pixels.',
    },
  },
};
