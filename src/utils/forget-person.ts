import { forgetBirth } from '@/hooks/use-age';
import { forgetHome } from '@/hooks/use-home';
import { forgetIdentity } from '@/utils/guest';
import { forgetDeal, forgetPlans } from '@/utils/kept-night-store';

/**
 * Signed out, account deleted, or another account on this phone: whoever holds it next must not get this person's age,
 * home, plans or invitations. A new guest id too: the old one is the key to them on the server. The account has all but
 * the home again after the next sign-in (docs/tech/AUTH.md "Signing out").
 */
export function forgetPerson() {
  forgetIdentity();
  forgetBirth();
  forgetHome();
  forgetDeal();
  forgetPlans();
}
