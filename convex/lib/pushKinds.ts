// The kinds of push a person can switch (Einstellungen → Mitteilungen) and their Android channels. Shared by the
// server (lib/notify.ts) and the app (src/utils/push.ts). Pure.

/** The kinds, in the order of the settings and of Android's channels. `news`: announcements (convex/announcements.ts). `tips`: to a Place's people (convex/nudges.ts); only they see its switch. */
export const PUSH_KINDS = ['drop', 'plans', 'places', 'morning', 'news', 'tips'] as const;
export type PushKind = (typeof PUSH_KINDS)[number];
/** `default`: what has no switch (a venue's activity, admin alerts). */
export type SendKind = PushKind | 'default';
/** Android channel per kind. Android lists an app's channels by id, so the ids carry the order of the settings. */
export const CHANNEL: Record<SendKind, string> = { default: 'default', drop: '1-drop', plans: '2-plans', places: '3-places', morning: '4-morning', news: '5-news', tips: '6-tips' };

/** Whether the account wants pushes (and the mails that stand in for them) of this kind. The Drop is opt-in; the others are on until switched off. */
export const wants = (user: { dropOptIn?: boolean; pushOff?: readonly string[] }, kind: SendKind) =>
  kind === 'default' || (kind === 'drop' ? !!user.dropOptIn : !user.pushOff?.includes(kind));
