// Team roles (docs/tech/MANAGE.md). Pure, no server imports: the manage client imports it as `@convex/lib/roles`.

/** Highest first, as the team screen lists them. Same as `role` in convex/schema.ts. */
export const ROLES = ['owner', 'manager', 'staff'] as const;
export type Role = (typeof ROLES)[number];

/** Pure: does `have` cover `need`? owner > manager > staff. */
export const roleCovers = (have: Role, need: Role) => ROLES.indexOf(have) <= ROLES.indexOf(need);
