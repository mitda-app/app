import { setupApple } from '@convex-dev/auth/methods/apple/server';
import { setupEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/server';
import type { EmailSenderOptions } from '@convex-dev/auth/methods/email-magic-link/server';
import { setupGoogle } from '@convex-dev/auth/methods/google/server';
import { setupConvexAuth } from '@convex-dev/auth/server';
import { makeFunctionReference } from 'convex/server';

import { components, internal } from './_generated/api';
import { env } from './lib/env';

type SendEmailRef = EmailSenderOptions['sendEmail'];

const auth = setupConvexAuth({ component: components.auth });
export const { signOut, refreshSession, isAuthenticated } = auth;

// OAuth may only return to our web origin, or (native apps) to our own /auth/app HTTP action, which bounces to mitda://.
const allowedRedirectOrigins = [new URL(env.SITE_URL).origin, ...(env.CONVEX_SITE_URL ? [new URL(env.CONVEX_SITE_URL).origin] : [])];

export const { sendEmailMagicLink, signInWithEmailMagicLink } = setupEmailMagicLink(auth, {
  component: components.authEmail,
  emailSender: {
    kind: 'resend',
    // Our own sender (convex/email.ts) instead of @convex-dev/resend, whose nested components the self-hosted backend rejects.
    // By name, not `internal.email.send`: that type would depend on this module and form a cycle.
    sendEmail: makeFunctionReference<'mutation'>('email:send') as unknown as SendEmailRef,
    apiKey: env.RESEND_API_KEY,
    from: env.AUTH_EMAIL_FROM,
  },
  url: `${env.SITE_URL}/auth/link`,
}).attachUserCallbacks({ createUser: internal.users.createUser });

export const { startSignInWithApple, completeSignInWithApple } = setupApple(auth, {
  component: components.authApple,
  allowedRedirectOrigins,
}).attachUserCallbacks({ createUser: internal.users.createUser, onSignIn: internal.users.onSignIn });

export const { startSignInWithGoogle, completeSignInWithGoogle } = setupGoogle(auth, {
  component: components.authGoogle,
  allowedRedirectOrigins,
}).attachUserCallbacks({ createUser: internal.users.createUser, onSignIn: internal.users.onSignIn });
