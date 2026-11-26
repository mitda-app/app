// Birth month + year as the device keeps it (docs/tech/AGE.md). The age math itself is in convex/lib/age.ts.
export type Birth = { year: number; month: number };

/** Years offered in the age sheet, youngest first: 10 to 100 years back (the range convex/users.ts accepts). */
export const birthYears = (now: number) => Array.from({ length: 91 }, (_, i) => new Date(now).getFullYear() - 10 - i);

export const serializeBirth = (birth: Birth) => `${birth.year}-${birth.month}`;

/** Reads a stored "2007-3". Anything else (empty, edited by hand) counts as not answered. */
export function parseBirth(raw: string | null | undefined): Birth | undefined {
  const [year, month, ...rest] = (raw ?? '').split('-').map(Number);
  const ok = rest.length === 0 && Number.isInteger(year) && year > 1900 && Number.isInteger(month) && month >= 1 && month <= 12;
  return ok ? { year, month } : undefined;
}
