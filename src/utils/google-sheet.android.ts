// Android's own Google account sheet (Credential Manager), in place of the browser (docs/tech/AUTH.md "Google, Android build").
import { reportError } from '@/utils/error-reports';

type Library = typeof import('react-native-nitro-google-signin');

/**
 * The ID token for our web client `clientId`, carrying `nonce`; 'cancelled' when the person closed the sheet; null
 * when this device cannot show it or Google refused (no native module, no Play services, the Android client not
 * registered for this build's signing key, …): the caller then signs in through the browser.
 */
export async function googleSheet(clientId: string, nonce: string): Promise<string | 'cancelled' | null> {
  let google: Library['GoogleOneTapSignIn'];
  try {
    // Loaded at the tap, not at app start: while the Schalter is off the library never runs. Loading it reaches for
    // the native module, which Expo Go and builds from before 1.45 don't have.
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only when the native module exists
    google = (require('react-native-nitro-google-signin') as Library).GoogleOneTapSignIn;
  } catch {
    return null;
  }
  try {
    google.configure({ webClientId: clientId, nonce });
    await google.checkPlayServices(false); // false: no system dialog about Play services, the browser takes over
    // The flow Google names for a "Sign in with Google" button: every account on the phone, and "add account".
    const answer = await google.presentExplicitSignIn();
    if (answer.type === 'cancelled') return 'cancelled';
    const idToken = answer.data?.idToken;
    if (!idToken) return null;
    // The library keeps the token and the profile on the phone as its own session; the app's session is ours.
    void google.signOut().catch(() => {});
    return idToken;
  } catch (e) {
    // A phone without Play services is expected. Anything else is a setup fault someone must see (docs/LAUNCH.md §5).
    if ((e as { code?: string }).code !== 'PLAY_SERVICES_NOT_AVAILABLE') reportError(e);
    return null;
  }
}
