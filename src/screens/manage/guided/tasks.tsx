// "Was willst du machen?": the few things a team comes for, as big buttons in plain verbs.
import { useWindowDimensions, View } from 'react-native';

import { cardSurface } from '@/components/card';
import { ThumbIcon } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { control, radius, space, useBrand, WideBreakpoint, type icons } from '@/constants/theme';
import { t } from '@/i18n';

type Family = Parameters<typeof ThumbIcon>[0]['family'];
export type Task = { key: string; icon: keyof typeof icons; family?: Family; label: string; onPress: () => void };

/** Two in a row on a phone, four at the desk. `show`: "Zeig's mir" leads here, that one says "Hier tippen". */
export function Tasks({ tasks, show, columns = 2 }: { tasks: readonly Task[]; show?: string; columns?: 2 | 4 }) {
  const brand = useBrand();
  const wide = useWindowDimensions().width >= WideBreakpoint;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
      {tasks.map((task) => {
        const here = task.key === show;
        return (
          <Touchable
            key={task.key}
            accessibilityRole="button"
            accessibilityLabel={here ? `${task.label}, ${t('manage.guided.tasks.here')}` : task.label}
            onPress={task.onPress}
            // Always the border's width, so nothing moves when one is pointed at.
            style={[cardSurface, { flexGrow: 1, flexBasis: wide && columns === 4 ? '20%' : '40%', minHeight: control.lg * 2, justifyContent: 'space-between', gap: space.md, padding: space.lg, borderWidth: space.xxs, borderColor: here ? brand.accent : 'transparent' }]}>
            <View style={{ alignItems: 'flex-start', gap: space.sm }}>
              <ThumbIcon icon={task.icon} family={task.family} />
              {here ? (
                <View style={{ paddingHorizontal: space.sm, paddingVertical: space.xs, borderRadius: radius.full, backgroundColor: brand.accent }}>
                  <ThemedText variant="captionStrong" tone="onAccent">
                    {t('manage.guided.tasks.here')}
                  </ThemedText>
                </View>
              ) : null}
            </View>
            <ThemedText variant="headline">{task.label}</ThemedText>
          </Touchable>
        );
      })}
    </View>
  );
}
