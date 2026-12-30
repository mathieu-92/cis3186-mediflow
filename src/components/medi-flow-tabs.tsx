import { BlurView } from 'expo-blur';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AnimatedButton } from './medi-flow-ui';
import { colors } from './medi-flow-theme';

const tabLabels: Record<string, string> = {
  index: 'My Day',
  store: 'Store',
  booking: 'Booking',
  checkout: 'Checkout',
};

const tabIcons: Record<string, ComponentProps<typeof Ionicons>['name']> = {
  index: 'sunny',
  store: 'bag-handle',
  booking: 'calendar',
  checkout: 'card',
};

export default function MediFlowTabs({ state, navigateToTab, insets }: BottomTabBarProps) {
  const routes = state.routes.filter((route) => tabLabels[route.name]);
  if (!routes.length) return null;

  return (
    <View pointerEvents="box-none" style={[styles.positioner, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <BlurView intensity={78} tint="dark" style={styles.glass}>
        <View style={styles.glassTint}>
          {routes.map((route) => {
            const selected = state.routes[state.index]?.key === route.key;
            const label = tabLabels[route.name];
            return (
              <AnimatedButton
                key={route.key}
                title={label}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => navigateToTab(route.key)}
                variant="plain"
                containerStyle={styles.tabItem}
                style={[styles.tabButton, selected && styles.selectedTabButton]}
              >
                <View style={styles.tabContent}>
                  <Ionicons
                    name={tabIcons[route.name]}
                    size={20}
                    color={selected ? colors.primaryDark : colors.muted}
                  />
                  <Text style={[styles.tabLabel, selected && styles.selectedTabLabel]}>{label}</Text>
                </View>
              </AnimatedButton>
            );
          })}
        </View>
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  positioner: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 0,
    paddingTop: 8,
    alignItems: 'center',
  },
  glass: {
    width: '100%',
    maxWidth: 520,
    borderRadius: 40,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  glassTint: {
    minHeight: 70,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(28,28,30,0.58)',
    paddingHorizontal: 6,
    paddingVertical: 5,
    gap: 3,
  },
  tabItem: { flex: 1 },
  tabButton: { flex: 1, minHeight: 58, paddingHorizontal: 2 },
  selectedTabButton: { backgroundColor: 'rgba(48,209,88,0.12)', borderRadius: 32 },
  tabContent: { alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { color: colors.muted, fontSize: 10, fontWeight: '600', letterSpacing: 0.1 },
  selectedTabLabel: { color: colors.primaryDark, fontWeight: '700' },
});
