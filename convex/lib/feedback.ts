// "Feedback an uns" (convex/feedback.ts): what the sheet and the server both know. Pure.
export const FEEDBACK_KINDS = ['missing', 'annoying', 'love', 'wrong'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const FEEDBACK_MAX = 1000;
