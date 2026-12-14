import { useEffect, useState } from 'react';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { ShareMenu } from '@/components/share-menu';
import { useToast } from '@/components/toast';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { shareStory, storyAvailable, storyReady, type StoryOf } from '@/utils/share';

/**
 * "Teilen" on event and place pages: the system share sheet. Where there is none (web without the Share API) the link
 * is copied instead: a toast says so, with the success haptic from `copyLink`. With a `story` and Instagram on the phone
 * it opens the platform's menu instead: "Link senden" (the same share sheet) or "In deine Story" (`ShareMenu`).
 * @use Sharing a page's link by its `path` and `title`. `compact` (the icon alone) in a detail page's action bar next to the filled button, the tonal button elsewhere. `story` on an event page, an open round's page and Pläne's hero when it is an event.
 * @not A share with its own flow or wording, such as a plan or an evening (`useShareLink` with a `Button`, or `SaveShareRow`). A hand-built share `IconButton`. A `story` for anything the server can't draw (places, plans, cancelled events, crew rounds).
 * @limit Owns its feedback (the system sheet, or the toast and haptic of the copy; a toast when the story fails): callers add none. The tonal form takes `flex: 1`, so it needs a row.
 */
export function ShareButton({ path, title, compact, story }: { path: string; title: string; /** The icon alone, next to the page's filled button. */ compact?: boolean; story?: StoryOf }) {
  const shareLink = useShareLink();
  const toStory = useStoryShare(path, story);
  const share = () => void shareLink(path, title);
  const trigger = (onPress: () => void, expanded?: boolean) =>
    compact ? (
      <IconButton icon="share" label={t('action.share')} iconSize="body" accessibilityState={{ expanded }} onPress={onPress} />
    ) : (
      <Button variant="tonal" icon="share" label={t('action.share')} accessibilityState={{ expanded }} style={{ flex: 1 }} onPress={onPress} />
    );
  return toStory ? <ShareMenu trigger={trigger} stretch={!compact} onLink={share} onStory={toStory} /> : trigger(share);
}

/**
 * "In deine Story" for this item, or null while Instagram can't take one (not installed, no app id, web, still asking).
 * Owns its failure toast. For a page whose share sits in its `PageMenu` instead of a `ShareButton`.
 */
export function useStoryShare(path: string, story: StoryOf | undefined) {
  const toast = useToast();
  const [ok, setOk] = useState(false);
  const wanted = !!story;
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    void storyAvailable().then((v) => live && setOk(v));
    return () => {
      live = false;
    };
  }, [wanted]);
  if (!story || !ok) return null;
  return () => {
    // The server draws the pictures on the first tap, which takes a few seconds: say so at once (owner, 2026-12-09).
    if (!storyReady(story)) toast.show(t('action.storyPreparing'));
    void shareStory(path, story).then((done) => done || toast.show(t('action.storyFailed')));
  };
}
