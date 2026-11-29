import { t } from '@/i18n';

/** "Lena", "Lena und Max", "Lena, Max und 3 weitere". `total`: how many there are in all, when `names` holds only the first few. */
export function people(names: string[], total = names.length) {
  const [a, b] = names;
  if (names.length <= 1) return a ?? '';
  return names.length === 2 ? t('social.crew.two', { a, b }) : t('social.crew.more', { a, b, count: Math.max(total, names.length) - 2 });
}
