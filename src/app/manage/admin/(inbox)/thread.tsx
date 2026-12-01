import { useLocalSearchParams } from 'expo-router';

import { AdminInboxThread } from '@/screens/manage/admin/inbox/pages';
import type { ThreadAbout } from '@/screens/manage/admin/thread';

const KINDS: readonly string[] = ['event', 'deal', 'series', 'place', 'request'] satisfies ThreadAbout['kind'][];

/** Exactly one of `organizerId`, `requestId`, `threadId`; `about*`: the item the answer is about. */
export default function AdminInboxThreadRoute() {
  const p = useLocalSearchParams<{ organizerId?: string; requestId?: string; threadId?: string; aboutKind?: string; aboutId?: string; aboutTitle?: string }>();
  const about = p.aboutId && p.aboutKind && KINDS.includes(p.aboutKind) ? { kind: p.aboutKind as ThreadAbout['kind'], id: p.aboutId, title: p.aboutTitle ?? '' } : undefined;
  return <AdminInboxThread organizerId={p.organizerId} requestId={p.requestId} threadId={p.threadId} about={about} />;
}
