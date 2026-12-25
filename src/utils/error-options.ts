// Crash and error reports to our own GlitchTip, which speaks the Sentry protocol (docs/tech/ERRORS.md). The settings,
// shared by the app (error-reports.ts) and the web, which loads Sentry later (error-reports.web.ts).
// No EXPO_PUBLIC_SENTRY_DSN (local dev, tests): nothing is sent.
import type { ReactNativeOptions } from '@sentry/react-native';

import { scrubUrl } from './scrub-url';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

export const errorOptions: ReactNativeOptions = {
  dsn,
  enabled: !!dsn,
  sendDefaultPii: false, // no IP, no user
  // Sideloaded test builds set their own, so test phones never count as production (.github/workflows/ios-dev-build.yml).
  environment: process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT || (__DEV__ ? 'development' : 'production'),
  // Screen changes and requests carry plan tokens in their URLs (scrub-url.ts); taps, logs and app state stay as the trail.
  beforeBreadcrumb: (b) => (b.category === 'navigation' || b.category === 'fetch' || b.category === 'xhr' ? null : b),
  beforeSend: (event) => {
    if (event.request?.url) event.request.url = scrubUrl(event.request.url);
    delete event.request?.headers?.Referer; // the page before may be a vote link, token and all
    return event;
  },
};
