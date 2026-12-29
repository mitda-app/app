import type { LoaderFunction } from 'expo-server';
import { useLoaderData, type ErrorBoundaryProps } from 'expo-router';

import { RouteError } from '@/components/page';
import { t } from '@/i18n';
import { HubPage } from '@/screens/site/hub';
import type { Hub } from '@/screens/site/hub/core';
import { hubMeta, loadHub } from '@/screens/site/hub/load';

export const loader: LoaderFunction<Hub | null> = (_request, params) => loadHub(String(params.where));

export const generateMetadata = (request: { url: string } | undefined, params: Record<string, string | string[]>) => hubMeta(String(params.where), undefined, request);

const Page = () => <HubPage hub={useLoaderData<typeof loader>()} />;

/** "Was ist los in …?" for a region or one of its towns (docs/tech/SEO.md "Hub pages"). Web only: the app opens Entdecken. */
export default function HubRoute() {
  return process.env.EXPO_OS === 'web' ? <Page /> : <HubPage hub={null} />;
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <RouteError error={error} retry={retry} body={t('hub.error')} />;
}
