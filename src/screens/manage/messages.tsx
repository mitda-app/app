import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useEffect, useState } from 'react';

import { api } from '@convex/_generated/api';
import { Message } from '@/components/screen-state';
import { t } from '@/i18n';

import { Page, PageSkeleton } from './page';
import { parseAbout } from './thread/model';
import { Composer, ThreadView, useThreadPages } from './thread/view';

type VenuePage = FunctionReturnType<typeof api.threads.mine>;

/**
 * /manage/[org]/messages (`org`) and /manage/join/messages (`request`): the conversation with us from the venue's side
 * (docs/tech/ADMIN.md "Conversations"). We are "mitda", never a person. Opening it marks it read (a venue; a requester
 * has no read call yet). `about` / `title`: `?about=<kind>:<id>&title=…`, an item the first message is about
 * (a form's "Frage dazu stellen"); a requester's message carries none.
 * shortcut: the page starts at the top; a long conversation scrolls down to the composer. `Page` would need a scroll ref to start at the end.
 */
export function ManageMessages({ org, request, about, title }: { org?: string; request?: string; about?: unknown; title?: unknown }) {
  const pages = useThreadPages<VenuePage>(org ? api.threads.mine : api.threads.forRequest, org ? { organizerId: org } : { requestId: request ?? '' });
  const send = useMutation(api.threads.send);
  const sendForRequest = useMutation(api.threads.sendForRequest);
  const read = useMutation(api.threads.read);
  const [now] = useState(() => Date.now());
  const [attach] = useState(() => (org ? parseAbout(about, title) : undefined));
  const data = pages.first;
  const unread = data?.thread?.unread ?? 0;

  useEffect(() => {
    if (org && unread > 0) read({ organizerId: org }).catch(() => {});
  }, [org, unread, read]);

  const pageTitle = t('manage.threads.title');
  if (!data) {
    return (
      <Page title={pageTitle}>
        <PageSkeleton />
      </Page>
    );
  }

  return (
    <Page title={pageTitle}>
      <ThreadView
        messages={pages.messages}
        viewer="venue"
        name={t('manage.shell.notice.fallback.venue')}
        org={org}
        now={now}
        more={pages.more}
        loadingMore={pages.loadingMore}
        onMore={pages.loadMore}
        empty={<Message icon="hand" title={t('manage.threads.emptyTitle')} body={t(org ? 'manage.threads.emptyBody' : 'manage.threads.requestEmptyBody')} />}
      />
      <Composer
        placeholder={t('manage.threads.venuePlaceholder')}
        about={attach}
        send={(body, a) => (org ? send({ organizerId: org, body, about: a }) : sendForRequest({ requestId: request ?? '', body }))}
      />
    </Page>
  );
}
