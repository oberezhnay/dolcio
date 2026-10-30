import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';

import { fonts, useTheme } from '@/theme';

import { AppText } from './app-text';
import { TabIcon, type TabIconName } from './tab-icon';

/** Route name → icon. Route names match the files in src/app/(tabs). */
const ICONS: Record<string, TabIconName> = {
  index: 'calendar',
  orders: 'orders',
  assortment: 'assortment',
  shopping: 'shopping',
  more: 'more',
};

/** Bottom navigation from the design: 72px, active tab has a primary pill behind the icon. */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 72 + insets.bottom,
          paddingBottom: insets.bottom,
        },
      ]}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const label = typeof options.title === 'string' ? options.title : route.name;
        const focused = state.index === index;

        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
            onPress={onPress}
            style={styles.tab}>
            <View style={[styles.pill, focused && { backgroundColor: colors.primary }]}>
              <TabIcon
                name={ICONS[route.name] ?? 'more'}
                color={focused ? colors.onPrimary : colors.textMuted}
              />
            </View>
            <AppText
              variant="caption"
              color={focused ? 'text' : 'textMuted'}
              numberOfLines={1}
              style={styles.label}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 4,
  },
  tab: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  pill: {
    width: 48,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: fonts.semiBold,
  },
});
