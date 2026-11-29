// Web: Sentry is a large part of the bundle, so it loads once the page is on screen and idle (W11). What goes wrong
// before that waits in `early` and is sent then. Native: error-reports.ts.
import { errorOptions } from './error-options';

type Sentry = typeof import('@sentry/react-native');
let sentry: Sentry | undefined;
const early: unknown[] = [];
const hold = (error: unknown) => early.length < 20 && early.push(error);

export const reportError = (error: unknown) => (sentry ? sentry.captureException(error) : hold(error));
// Sentry.wrap only adds its touch trail and profiler on the web; a render error reaches the root ErrorBoundary anyway.
export const withErrorReports = <T>(root: T) => root;

if (typeof window !== 'undefined' && errorOptions.enabled) {
  const onError = (e: ErrorEvent) => hold(e.error ?? e.message);
  const onRejection = (e: PromiseRejectionEvent) => hold(e.reason);
  addEventListener('error', onError);
  addEventListener('unhandledrejection', onRejection);
  const load = () =>
    import('@sentry/react-native').then((loaded) => {
      loaded.init(errorOptions);
      // From here on Sentry's own handlers catch what is uncaught.
      removeEventListener('error', onError);
      removeEventListener('unhandledrejection', onRejection);
      sentry = loaded;
      early.splice(0).forEach((error) => loaded.captureException(error));
    });
  const idle = () => (window.requestIdleCallback ?? setTimeout)(() => void load().catch(() => {}));
  if (document.readyState === 'complete') idle();
  else addEventListener('load', idle, { once: true });
}
