import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { t } from '@/i18n';

import { SearchField } from '../rows';
import { AdminScreen } from './panes';
import { hitPath } from './search/hits';
import { SearchResults, useAdminSearch } from './search/results';

/** /manage/admin/search: search everywhere on a phone, opened from the bar of every admin screen, the field focused. It lives in the Mehr tab. */
export function AdminSearch() {
  const router = useRouter();
  const [text, setText] = useState('');
  const result = useAdminSearch(text);
  return (
    <AdminScreen title={t('manage.search.title')}>
      <SearchField label={t('manage.search.label')} onSearch={setText} autoFocus />
      <SearchResults result={result} onPick={(hit) => router.push(hitPath(hit) as Href)} />
    </AdminScreen>
  );
}
