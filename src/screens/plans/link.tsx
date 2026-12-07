import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Field } from '@/components/form';
import { Sheet, useGoBack } from '@/components/sheet';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { convex } from '@/utils/convex';
import { guestToken, rememberPlan } from '@/utils/guest';
import { WEB_ORIGIN } from '@/utils/origins';
import { linkToken } from '@/utils/plans-tab';

// Only our own vote links count: the public site (the host the app's links are registered for) and this build's web origin.
const HOSTS = ['mitda.de', ...(WEB_ORIGIN ? [WEB_ORIGIN.replace(/^https?:\/\//, '')] : [])];
// Thrown inside `run`, so the sheet's status line says it in our words.
const GONE = 'gone';

/**
 * /plan-link, "Link einfügen" (docs/tech/CONVERSION.md): someone voted in the browser without an account and then got
 * the app. Android carries the plan through Play; here the link from the chat does it on every platform. The link is
 * checked (is it a vote link, does the plan still exist), the device remembers the plan as the vote page would, and
 * the tab shows it on return: under "Braucht dich", to be answered in place.
 */
export function PlanLinkSheet() {
  const close = useGoBack();
  const [text, setText] = useState('');
  const { run, busy, error, fail } = useRun((e) => t(e instanceof Error && e.message === GONE ? 'planTab.linkGone' : 'common.loadError'));

  const add = async () => {
    const token = linkToken(text, HOSTS);
    if (!token) return fail(t('planTab.linkBad'));
    const ok = await run(async () => {
      if (!(await convex.query(api.plans.get, { token, guestToken: guestToken() }))) throw new Error(GONE);
      rememberPlan(token);
    }, t('planTab.linkDone'));
    if (ok) close();
  };

  return (
    <Sheet
      title={t('planTab.link')}
      body={t('planTab.linkBody')}
      status={{ text: error, error: true }}
      actions={<Button label={t('planTab.linkAction')} busy={busy} disabled={!text.trim()} onPress={add} />}>
      <Field flush label={t('planTab.linkLabel')} value={text} onChangeText={setText} onSubmit={add} placeholder="https://" keyboardType="url" autoCapitalize="none" />
    </Sheet>
  );
}
