// Crash and error reports (docs/tech/ERRORS.md), settings in error-options.ts. The web loads Sentry later: error-reports.web.ts.
import * as Sentry from '@sentry/react-native';

import { errorOptions } from './error-options';

Sentry.init(errorOptions);

export const reportError = (error: unknown) => Sentry.captureException(error);
export const withErrorReports = Sentry.wrap;
