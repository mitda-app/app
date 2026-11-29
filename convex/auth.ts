import { setupApple } from '@convex-dev/auth/methods/apple/server';
import { setupEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/server';
import type { EmailSenderOptions } from '@convex-dev/auth/methods/email-magic-link/server';
import { setupGoogle } from '@convex-dev/auth/methods/google/server';
import { setupConvexAuth } from '@convex-dev/auth/server';
import { makeFunctionReference, type GenericDataModel, type GenericMutationCtx, type RegisteredMutation } from 'convex/server';
import { v, type ObjectType, type PropertyValidators } from 'convex/values';

import { components, internal } from './_generated/api';
import { action, internalMutation, internalQuery } from './_generated/server';
import { verifyAppleToken } from './lib/appleToken';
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

// Native Sign in with Apple (iOS sheet, no website): the app sends the identity token Apple gave it. Its audience is the
// app's bundle id, not the Services ID, but Apple's `sub` is per team, so it finds the same account as the web flow.
// Uses the library's custom-method hooks (bindMethod, _internal_dangerous_createAccount), not public yet: check them on
// every @convex-dev/auth upgrade (docs/tech/AUTH.md).
const APP_BUNDLE_ID = 'de.mitda.app';
const APPLE_KEYS_URL = 'https://appleid.apple.com/auth/keys';

type Tokens = { userId: string } & Record<string, unknown>;
type NativeCtx = GenericMutationCtx<GenericDataModel> & {
  convexAuth: {
    completeSignUp(a: { profile: object; authenticatedBy: object }): Promise<Tokens>;
    completeSignIn(a: { userId: string; profile: object; authenticatedBy: object }): Promise<Tokens>;
  };
};
type Bindable = {
  bindMethod(o: { name: string; createUser: unknown; onSignIn: unknown }): {
    authMutation<A extends PropertyValidators, R>(fn: { args: A; handler: (ctx: NativeCtx, args: ObjectType<A>) => Promise<R> }): RegisteredMutation<'public', ObjectType<A>, Promise<R>>;
  };
};
// Its own method name (the library allows one binding per name); users.ts files its bans under 'apple'.
const appleNative = (auth as unknown as Bindable).bindMethod({ name: 'appleNative', createUser: internal.users.createUser, onSignIn: internal.users.onSignIn });

export const signInWithAppleNative = appleNative.authMutation({
  args: { identityToken: v.string(), name: v.optional(v.string()) },
  handler: async (ctx, { identityToken, name }) => {
    const row = await ctx.db.query('appleKeys').first();
    const claims = await verifyAppleToken(identityToken, (row?.keys as JsonWebKey[] | undefined) ?? [], APP_BUNDLE_ID);
    // The app fetches Apple's current keys (refreshAppleKeys) and tries once more.
    if (claims === 'unknownKey') return { status: 'error' as const, userError: { error: 'KEYS' } };
    if (!claims) return { status: 'error' as const, userError: { error: 'INVALID_TOKEN' } };
    // As the library's normalizeAppleProfile; the name, which Apple only gives on the first sign-in, comes from the app.
    const profile = {
      id: claims.sub,
      email: claims.email,
      emailVerified: claims.email_verified === true || claims.email_verified === 'true',
      name: name?.trim().slice(0, 60) || undefined,
    };
    const authenticatedBy = components.authApple;
    const userId = await ctx.runQuery(components.authApple.provider.getUserIdByAccount, { providerAccountId: profile.id });
    if (userId !== null) return { status: 'complete' as const, tokens: await ctx.convexAuth.completeSignIn({ userId, profile, authenticatedBy }) };
    const tokens = await ctx.convexAuth.completeSignUp({ profile, authenticatedBy });
    await ctx.runMutation(components.authApple.provider._internal_dangerous_createAccount, { providerAccountId: profile.id, userId: tokens.userId });
    return { status: 'complete' as const, tokens };
  },
});

/** Fetches Apple's sign-in keys when they rotated (a token named a key we lack); at most once a minute. */
export const refreshAppleKeys = action({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const fetchedAt = await ctx.runQuery(internal.auth.appleKeysFetchedAt, {});
    if (fetchedAt && Date.now() - fetchedAt < 60_000) return null;
    const res = await fetch(APPLE_KEYS_URL);
    if (!res.ok) throw new Error(`Apple keys: ${res.status}`);
    const { keys } = (await res.json()) as { keys: JsonWebKey[] };
    await ctx.runMutation(internal.auth.storeAppleKeys, { keys });
    return null;
  },
});

export const appleKeysFetchedAt = internalQuery({
  args: {},
  handler: async (ctx) => (await ctx.db.query('appleKeys').first())?.fetchedAt ?? null,
});

export const storeAppleKeys = internalMutation({
  args: { keys: v.array(v.any()) },
  returns: v.null(),
  handler: async (ctx, { keys }) => {
    const row = await ctx.db.query('appleKeys').first();
    if (row) await ctx.db.patch(row._id, { keys, fetchedAt: Date.now() });
    else await ctx.db.insert('appleKeys', { keys, fetchedAt: Date.now() });
    return null;
  },
});
