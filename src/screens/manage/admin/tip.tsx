// "Der Tipp" on the admin's page of a place or an event (docs/tech/GUIDES.md): one insider line, as a row that says
// what is stored. A tap opens it in its own sheet, whose save sends only the tip.
import { useMutation, useQuery } from 'convex/react';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { TIP_MAX } from '@convex/lib/guides';
import { ListRow, Section } from '@/components/form';
import { t } from '@/i18n';

import { TextSheet } from './actions';

export function TipSection({ kind, id }: { kind: 'event' | 'place'; id: string }) {
  const tip = useQuery(api.guides.tipOf, { kind, id });
  const setTip = useMutation(api.guides.setTip);
  const [editing, setEditing] = useState(false);
  const title = t('manage.more.guides.tip.title');
  return (
    <>
      <Section title={title}>
        {/* Not known yet is not "none": the row waits without its words and takes no tap. */}
        <ListRow icon="feedback" title={tip === undefined ? '' : tip || t('manage.more.guides.tip.empty')} accessory="edit" onPress={tip === undefined ? undefined : () => setEditing(true)} />
      </Section>
      {editing && tip !== undefined ? (
        <TextSheet field={{ label: title, hint: t('manage.more.guides.tip.hint', { max: TIP_MAX }), multiline: true, maxLength: TIP_MAX }} stored={tip} save={(text) => setTip({ kind, id, tip: text })} onClose={() => setEditing(false)} />
      ) : null}
    </>
  );
}
