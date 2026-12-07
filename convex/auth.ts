import { setupApple } from '@convex-dev/auth/methods/apple/server';
import { setupEmailMagicLink } from '@convex-dev/auth/methods/email-magic-link/server';
import type { EmailSenderOptions } from '@convex-dev/auth/methods/email-magic-link/server';
import { setupGoogle } from '@convex-dev/auth/methods/google/server';
import { getAuthUserId, setupConvexAuth } from '@convex-dev/auth/server';
import { makeFunctionReference, type GenericDataModel, type GenericMutationCtx, type RegisteredMutation } from 'convex/server';
import { ConvexError, v, type ObjectType, type PropertyValidators } from 'convex/values';

import { components, internal } from './_generated/api';
import { action, internalMutation, internalQuery, mutation, type QueryCtx } from './_generated/server';
import { requireUser } from './lib/access';
import { verifyAppleToken } from './lib/appleToken';
import { env } from './lib/env';
import { saltedHash } from './lib/rateLimit';
import { bannedSignIn } from './users';

type SendEmailRef = EmailSenderOptions['sendEmail'];

const auth = setupConvexAuth({ component: components.auth });
export const { signOut, refreshSession, isAuthenticated } = auth;

// OAuth may only return to our web origin, or (native apps) to our own /auth/app HTTP action, which bounces to mitda://.
const allowedRedirectOrigins = [new URL(env.SITE_URL).origin, ...(env.CONVEX_SITE_URL ? [new URL(env.CONVEX_SITE_URL).origin] : [])];

// Only the sending is the library's: the sign-in itself is ours (`signInWithEmailMagicLink` below), so it can link accounts.
export const { sendEmailMagicLink } = setupEmailMagicLink(auth, {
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

type Tokens = { accessToken: string; refreshToken: string; refreshTokenExpiresAt: number; userId: string };
type NativeCtx = GenericMutationCtx<GenericDataModel> & {
  convexAuth: {
    completeSignUp(a: { profile: object; authenticatedBy: object }): Promise<Tokens>;
    completeSignIn(a: { userId: string; profile: object; authenticatedBy: object }): Promise<Tokens>;
    signUpWithoutSession(a: { profile: object }): Promise<{ userId: string }>;
  };
};
type Bindable = {
  bindMethod(o: { name: string; createUser: unknown; onSignIn: unknown }): {
    authMutation<A extends PropertyValidators, R>(fn: { args: A; handler: (ctx: NativeCtx, args: ObjectType<A>) => Promise<R> }): RegisteredMutation<'public', ObjectType<A>, Promise<R>>;
  };
};
const bind = (auth as unknown as Bindable).bindMethod;

/**
 * Signs in with the emailed link's code and the secret of the device that asked: the library's own
 * `signInWithEmailMagicLink`, step for step, with one difference. For an address no sign-in link account has, the
 * library calls `createUser` blind; here it gets the address the link just proved, so an account for which Apple or
 * Google verified that same address is signed in instead of a second one being made (docs/tech/AUTH.md "Linking").
 * The purpose string is the library's, not exported: **check it on every @convex-dev/auth upgrade**
 * (methods/email-magic-link/server.ts `SIGN_IN_PURPOSE`); a mismatch makes every link "expired".
 */
const SIGN_IN_PURPOSE = 'convexAuth/emailMagicLink/signIn';
// The library binds 'emailMagicLink' for the sending, and allows one binding per name.
// `onSignIn` notes the address in `signIns`, which is what linking reads (never the mail component's rate-limited lookup).
const emailLink = bind({ name: 'emailLink', createUser: internal.users.createUser, onSignIn: internal.users.onSignIn });

export const signInWithEmailMagicLink = emailLink.authMutation({
  args: { emailCode: v.string(), browserSecret: v.string() },
  handler: async (ctx, { emailCode, browserSecret }) => {
    const custom = components.authEmail.challenge.custom;
    const claim = { emailCode, browserSecret, purpose: SIGN_IN_PURPOSE };
    // Looked at before it is claimed, in this same transaction, to learn whether the address has an account.
    const peek = await ctx.runQuery(custom.peek, { ...claim, currentUserId: null });
    if (!peek.success) {
      if (peek.userError.error === 'WRONG_USER') throw new Error('Unexpected WRONG_USER in a magic link'); // the flow starts for no user
      return { status: 'error' as const, userError: peek.userError };
    }
    // What the link proved: the mailbox of this address.
    const proven = { email: peek.email, emailVerified: true };
    let profile: object = proven;
    let userId = peek.emailOwnerId;
    if (userId === null) {
      userId = (await ctx.convexAuth.signUpWithoutSession({ profile: proven })).userId;
      // A linked account that has a sign-in address already keeps that one: the link is used up, nothing is recorded.
      const has = (await ctx.runQuery(components.authEmail.verifiedEmails.getEmails, { userId })).length > 0;
      const done = has ? await ctx.runMutation(custom.complete, { ...claim, currentUserId: null }) : await ctx.runMutation(custom._internal_dangerous_completeForNewUser, { ...claim, userId });
      if (!done.success) throw new Error(`Unexpected error when recording the email address: ${done.userError.error}`); // rolls the new user back
      if (has) profile = {};
    } else {
      const done = await ctx.runMutation(custom.complete, { ...claim, currentUserId: null });
      if (!done.success || done.emailOwnerId !== userId) throw new Error('Unexpected error when claiming the magic link');
    }
    return { status: 'complete' as const, tokens: await ctx.convexAuth.completeSignIn({ userId, profile, authenticatedBy: components.authEmail }) };
  },
});

// Its own method name (the library allows one binding per name); users.ts files its bans under 'apple'.
const appleNative = bind({ name: 'appleNative', createUser: internal.users.createUser, onSignIn: internal.users.onSignIn });

export const signInWithAppleNative = appleNative.authMutation({
  // `link`: "Anmeldung hinzufügen" in Konto. The Apple account joins the signed-in account instead of making one.
  args: { identityToken: v.string(), name: v.optional(v.string()), link: v.optional(v.boolean()) },
  handler: async (ctx, { identityToken, name, link }) => {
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
    if (link) {
      // As at sign-up (`users.createUser`): a banned Apple ID or address gets into no account, a fresh one included.
      if (await bannedSignIn(ctx as unknown as QueryCtx, { name: 'appleNative', profile })) return { status: 'error' as const, userError: { error: 'BANNED' } };
      const me = await getAuthUserId(ctx);
      if (!me) return { status: 'error' as const, userError: { error: 'SIGNED_OUT' } };
      // Another account's way in: nothing is merged and nobody is switched over. The app says so.
      if (userId !== null && userId !== me) return { status: 'error' as const, userError: { error: 'TAKEN' } };
      if (userId === null) await ctx.runMutation(components.authApple.provider._internal_dangerous_createAccount, { providerAccountId: profile.id, userId: me });
      return { status: 'complete' as const, tokens: await ctx.convexAuth.completeSignIn({ userId: me, profile, authenticatedBy }) };
    }
    if (userId !== null) return { status: 'complete' as const, tokens: await ctx.convexAuth.completeSignIn({ userId, profile, authenticatedBy }) };
    const tokens = await ctx.convexAuth.completeSignUp({ profile, authenticatedBy });
    await ctx.runMutation(components.authApple.provider._internal_dangerous_createAccount, { providerAccountId: profile.id, userId: tokens.userId });
    return { status: 'complete' as const, tokens };
  },
});

/**
 * "Anmeldung hinzufügen" in Konto, for Apple and Google in the browser (docs/tech/AUTH.md "Linking"). The library has
 * no linking: its sign-in makes a new account for an unknown provider account. So the app starts and finishes the flow
 * through these two instead. The start notes which account asked, under the flow's `state` (which only the browser
 * that started it holds); the finish marks that note live and runs the library's own completion in the same
 * transaction, where `users.createUser` hands back the noted account instead of a new one.
 */
const LINK_TTL_MS = 10 * 60_000; // as long as the library keeps the flow
type Envelope = { status: 'complete'; tokens: Tokens } | { status: 'error'; userError: { error: 'INVALID_CODE' } };

const startLink = (start: string) =>
  mutation({
    args: { redirectTo: v.string() },
    handler: async (ctx, args): Promise<{ redirect: string; state: string }> => {
      const user = await requireUser(ctx);
      // By name, not `api.auth.…`: that type would depend on this module and form a cycle.
      const flow: { redirect: string; state: string } = await ctx.runMutation(makeFunctionReference<'mutation'>(start), args);
      const id = await ctx.db.insert('linkIntents', { stateHash: await saltedHash(flow.state), userId: user._id });
      await ctx.scheduler.runAfter(LINK_TTL_MS, internal.auth.dropLink, { id });
      return flow;
    },
  });

const finishLink = (complete: string) =>
  mutation({
    args: { code: v.string(), state: v.string() },
    handler: async (ctx, args): Promise<Envelope> => {
      const stateHash = await saltedHash(args.state);
      const intent = await ctx.db
        .query('linkIntents')
        .withIndex('by_state', (q) => q.eq('stateHash', stateHash))
        .unique();
      if (!intent) return { status: 'error', userError: { error: 'INVALID_CODE' } };
      await ctx.db.patch(intent._id, { live: true });
      const done: Envelope = await ctx.runMutation(makeFunctionReference<'mutation'>(complete), args);
      // Still there: `createUser` did not run, so the provider account has an account already.
      if (await ctx.db.get(intent._id)) await ctx.db.delete(intent._id);
      // Another account's way in. Thrown, so the sign-in is rolled back: nothing is merged and nobody is switched over.
      if (done.status === 'complete' && done.tokens.userId !== intent.userId) throw new ConvexError('taken');
      return done;
    },
  });

export const startLinkWithApple = startLink('auth:startSignInWithApple');
export const linkWithApple = finishLink('auth:completeSignInWithApple');
export const startLinkWithGoogle = startLink('auth:startSignInWithGoogle');
export const linkWithGoogle = finishLink('auth:completeSignInWithGoogle');

export const dropLink = internalMutation({
  args: { id: v.id('linkIntents') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    if (await ctx.db.get(id)) await ctx.db.delete(id);
    return null;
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
