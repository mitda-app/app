// "So kennen wir dich" (docs/design/mockups/ai-place.html, section 4): the few things our suggestions go by, in sentences
// a colleague would say, each correctable in one sheet. The lines and what they do: convex/profile.ts.
import { useMutation, useQuery } from 'convex/react';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Field, ListRow, Section, ThumbIcon, thumbTile } from '@/components/form';
import { Fold, Swap } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { categoryColors } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';

import { Block } from '../page';
import { useSuggestRun } from './run';
import { WeekBars } from './week';
import { iconOf, lineText, placeholderOf, quietOf, whyText, type Known } from './words';

const k = (key: string, options?: Record<string, unknown>) => t<string>(`manage.suggest.know.${key}`, options);

/** The body of the sheet for one line: what we think and why, one empty field, one red way out. Also a step of the text sheet (./post.tsx). */
export function LineEditor({ placeId, line, onDone, onBack }: { placeId: string; line: Known; onDone: () => void; onBack?: () => void }) {
  const save = useMutation(api.profile.save);
  const toast = useToast();
  const [text, setText] = useState('');
  const { busy, error, run } = useSuggestRun((code) => (code === 'bad line' ? k('bad') : undefined));
  const { key } = line;
  return (
    <Sheet
      title={k('editTitle')}
      body={k('editBody', { line: lineText(line), why: whyText(line) })}
      onBack={onBack}
      status={{ text: error, error: true }}
      actions={
        <>
          {/* No toast: the result is on the page, in the same row. */}
          <Button label={k('save')} busy={busy} disabled={text.trim().length < 3} onPress={() => run(() => save({ placeId, key, text }), onDone)} />
          <Button
            variant="plain"
            tone="destructive"
            label={k('forget')}
            onPress={() =>
              run(
                () => save({ placeId, key, text: null }),
                () => {
                  onDone();
                  // Back to their own words, or to what we thought.
                  const undo = () => void save(line.text ? { placeId, key, text: line.text } : { placeId, key, text: null, undo: true }).catch(() => {});
                  toast.show(k('forgotten'), { undo });
                },
              )
            }
          />
        </>
      }>
      <Section>
        <Field label={k('editLabel')} value={text} onChangeText={setText} placeholder={placeholderOf(line)} multiline maxLength={160} />
      </Section>
    </Sheet>
  );
}

/** The block on the Place tab; nothing until there is enough to say (convex/lib/profile.ts `LINES_MIN`). */
export function KnowBlock({ placeId }: { placeId: string }) {
  const [now] = useState(() => queryClock());
  const known = useKept(useQuery(api.profile.lines, { placeId, now }), placeId);
  const [open, setOpen] = useState<Known>();
  const lines = known?.lines ?? [];
  return (
    <>
      <Fold>
        {lines.length > 0 ? (
          <Block title={k('title')} hint={k('hint')}>
            <Section>
              {lines.map((l) => {
                const quiet = quietOf(l);
                const [icon, family] = iconOf(l);
                return (
                  <Swap key={l.key} id={l.text ?? l.key}>
                    <ListRow
                      leading={
                        quiet && known?.bars ? (
                          <View style={[thumbTile, { backgroundColor: categoryColors.blue.soft }]}>
                            <WeekBars tile bars={known.bars} quiet={quiet} color={categoryColors.on} />
                          </View>
                        ) : (
                          <ThumbIcon icon={icon} family={family} />
                        )
                      }
                      title={lineText(l)}
                      subtitle={whyText(l)}
                      onPress={() => setOpen(l)}
                    />
                  </Swap>
                );
              })}
            </Section>
          </Block>
        ) : null}
      </Fold>
      {open ? (
        <RouteSheet onClose={() => setOpen(undefined)}>
          <LineEditor placeId={placeId} line={open} onDone={() => setOpen(undefined)} />
        </RouteSheet>
      ) : null}
    </>
  );
}
