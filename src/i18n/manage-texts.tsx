import { Suspense, use, type ComponentType, type ReactNode } from 'react';

import { i18n } from './index';

const add = ({ de, en }: typeof import('./manage')) => i18n.store({ de: { manage: de }, en: { manage: en } });

/** In a browser: the texts on their way, a file of their own. The app and the server have everything at hand. */
let coming: Promise<void> | undefined;
// eslint-disable-next-line @typescript-eslint/no-require-imports -- an import on top would put the texts into every page's bundle
if (process.env.EXPO_OS !== 'web' || process.env.EXPO_SERVER) add(require('./manage') as typeof import('./manage'));
else coming = import('./manage').then(add);

/**
 * A route of the manage area: shown once the area's texts are there. Goes around `/manage`'s layout, which holds every
 * page below it, and around the sheets of the area that have a route of their own. What guest pages read of `manage` is
 * in ./manage/base.ts. `waiting`: shown meanwhile. The module itself is read earlier, so no text may be read while it loads (manage.test.ts).
 */
export function withManageTexts<P extends object>(Screen: ComponentType<P>, waiting?: ReactNode) {
  function Ready(props: P) {
    if (coming) use(coming);
    return <Screen {...props} />;
  }
  return function ManageTexts(props: P) {
    return (
      <Suspense fallback={waiting}>
        <Ready {...props} />
      </Suspense>
    );
  };
}
