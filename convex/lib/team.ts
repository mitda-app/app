import { DAY } from './time.ts';

/** How long a team invite link works. */
export const INVITE_TTL = 7 * DAY;

/** Pure: is `membershipId` the only owner in `members`? The last owner can't be demoted, removed or leave (docs/tech/MANAGE.md). */
export function isLastOwner(members: { _id: string; role: string }[], membershipId: string) {
  return (
    members.some((m) => m._id === membershipId && m.role === 'owner') &&
    !members.some((m) => m._id !== membershipId && m.role === 'owner')
  );
}
