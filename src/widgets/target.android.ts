import { Directory, Paths } from 'expo-file-system';

import { MitdaWidgets } from '../../modules/mitda-widgets';
import type { Target } from './core';

// Android: the cards go to the local module (modules/mitda-widgets), which draws them itself, keeps them on the phone
// and redraws by its own alarm when the next one is due. Android has no timeline, so `strict`: every card ends by itself.
export const target: Target | undefined = MitdaWidgets
  ? {
      // The module draws its own starting card from the phone's language, also before the app has ever run.
      start: () => {},
      write: (kind, slots) => MitdaWidgets!.set(kind, JSON.stringify(slots)),
      // The cache: a picture the system clears is fetched again at the next sync, the card is type on the poster until then.
      dir: () => new Directory(Paths.cache, 'widgets').uri,
      strict: true,
    }
  : undefined;
