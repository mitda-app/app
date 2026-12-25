// A venue's next step in words and as buttons (docs/tech/ADMIN.md "Rework v4"): the same on its tile in the list and on
// its page, so what the list offers is what the page offers. What the step is: status.ts `nextStep`.
import { useMutation } from 'convex/react';
import { useRouter, type Href } from 'expo-router';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import type { Gap } from '@convex/lib/placeGaps';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';

import { gapLabel } from '../../gaps';
import { useRowAction } from '../actions';
import { nextStep, type StepInput } from './status';

type Place = { _id: Id<'places'>; name: string; address: string; status: string; gaps: Gap[] };
/** What both `adminContent.venues` rows and `adminContent.venue` carry. */
export type StepVenue = Omit<StepInput, 'places'> & { _id: Id<'organizers'>; name: string; places: Place[]; approvedCount: number; trustAfter: number };
export type StepAction = { key: string; label: string; onPress: () => void };

const gapsOf = (place: Place) => place.gaps.map(gapLabel).join(', ');

/** What is open, in a line: "Ort ist noch nicht sichtbar". Without a step: how far it is to "Vertraut", or that it runs. */
export function stepWhat(v: StepVenue) {
  const step = nextStep(v);
  if (step.kind === 'review') return t('manage.venues.what.review', { count: v.waiting });
  if (step.kind !== 'none') return t(`manage.venues.what.${step.kind}`);
  return v.stage === 'trust' ? t('manage.venues.what.trust', { done: v.approvedCount, total: v.trustAfter }) : t('manage.venues.what.live');
}

/** One more line for the venue's page: which place, which entries, which gaps. */
export function stepDetail(v: StepVenue) {
  const step = nextStep(v);
  if (step.kind === 'publish') return t('manage.venues.detail.publish', { place: step.place.name, address: step.place.address });
  if (step.kind === 'profile') return t('manage.venues.detail.profile', { gaps: gapsOf(step.place) });
  if (step.kind === 'review') return v.review.map((r) => r.title).join(', ') || undefined;
  return step.kind === 'none' ? undefined : t(`manage.venues.detail.${step.kind}`);
}

/**
 * The step's buttons, the first one the step itself. One call is done in place after an ask (publish, approve one or
 * two, remind); the rest leads to where it is done. `onTalk`: to the venue's conversation, `onProfile`: to its profile;
 * each is left out where that is already on screen. `onAssign`: the sheet that gives it a Place we already list.
 */
export function useStepActions(v: StepVenue, { onTalk, onProfile, onAssign }: { onTalk?: () => void; onProfile?: () => void; onAssign: () => void }): StepAction[] {
  const router = useRouter();
  const act = useRowAction();
  const updatePlace = useMutation(api.admin.updatePlace);
  const reviewItem = useMutation(api.admin.reviewItem);
  const send = useMutation(api.threads.adminSend);
  const go = (path: string) => () => router.push(path as Href);
  const step = nextStep(v);
  const inbox = go(`/manage/admin/inbox?venue=${v._id}`);
  const answer: StepAction[] = onTalk ? [{ key: 'answer', label: t('manage.venues.do.answer'), onPress: onTalk }] : [];

  const own = (): StepAction[] => {
    switch (step.kind) {
      case 'place':
        // The listed one first: most Places are in already, and a second entry for the same bar has to be merged again.
        return [
          { key: 'assign', label: t('manage.venues.do.assign'), onPress: onAssign },
          { key: 'place', label: t('manage.venues.do.place'), onPress: go(`/manage/admin/place/new?venue=${v._id}`) },
        ];
      case 'publish': {
        const { place } = step;
        const publish = () =>
          confirm({
            title: t('manage.venues.publishTitle', { name: place.name }),
            // A notice, never a block: we may publish a thin profile on purpose.
            body: [t('manage.venues.publishBody', { address: place.address }), place.gaps.length > 0 && t('manage.admin.publishWithGaps', { list: gapsOf(place) })].filter(Boolean).join('\n'),
            action: t('manage.venues.do.publish'),
            destructive: false,
            onConfirm: () => void act(() => updatePlace({ placeId: place._id, status: 'published' }), t('manage.venues.published')),
          });
        return [
          { key: 'publish', label: t('manage.venues.do.publish'), onPress: publish },
          { key: 'pin', label: t('manage.venues.do.pin'), onPress: go(`/manage/admin/place/${place._id}`) },
        ];
      }
      case 'review': {
        const { approve } = step;
        if (approve.length === 0) return [{ key: 'review', label: t('manage.venues.do.review', { count: v.waiting }), onPress: inbox }];
        const approveAll = () =>
          confirm({
            title: t('manage.venues.approveTitle', { count: approve.length, title: approve[0].title }),
            body: approve.length > 1 ? approve.map((r) => r.title).join(', ') : t('manage.venues.approveBody'),
            action: t('manage.admin.approve'),
            destructive: false,
            onConfirm: () =>
              void act(async () => {
                for (const r of approve) await reviewItem({ kind: r.kind, id: r.id, approve: true });
              }, t('manage.admin.approved')),
          });
        return [
          { key: 'approve', label: t('manage.venues.do.approve', { count: approve.length }), onPress: approveAll },
          { key: 'look', label: t('manage.venues.do.look'), onPress: inbox },
        ];
      }
      case 'answer':
        return answer;
      case 'profile': {
        const text = t('manage.venues.remindText', { place: step.place.name, gaps: gapsOf(step.place) });
        const remind = () =>
          confirm({
            title: t('manage.venues.remindTitle', { name: v.name }),
            body: text,
            action: t('manage.venues.remindAction'),
            destructive: false,
            onConfirm: () => void act(() => send({ organizerId: v._id, body: text }), t('manage.venues.reminded')),
          });
        return [{ key: 'remind', label: t('manage.venues.do.remind'), onPress: remind }, ...(onProfile ? [{ key: 'fill', label: t('manage.venues.do.fill'), onPress: onProfile }] : [])];
      }
      case 'post':
        return [{ key: 'event', label: t('manage.venues.do.event'), onPress: go(`/manage/${v._id}/event/new`) }];
      case 'none':
        return [];
    }
  };
  // A message that waits is answered from every step.
  return v.unread > 0 && step.kind !== 'answer' ? [...own(), ...answer] : own();
}
