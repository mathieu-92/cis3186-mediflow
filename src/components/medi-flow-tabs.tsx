import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, type MediFlowTab } from './medi-flow-theme';

const tabs: { key: MediFlowTab; label: string; path: '/' | '/store' | '/booking' | '/checkout' }[] = [
  { key: 'index', label: 'My Day', path: '/' },
  { key: 'store', label: 'Store', path: '/store' },
  { key: 'booking', label: 'Booking', path: '/booking' },
  { key: 'checkout', label: 'Checkout', path: '/checkout' },
];

export function MediFlowTabs({ activeTab }: { activeTab: MediFlowTab }) {
  const router = useRouter();

  return (
    <SafeAreaView edges={['bottom']} style={styles.safeArea}>
      <View accessibilityRole="tablist" style={styles.tabBar}>
        {tabs.map((tab) => {
          const selected = tab.key === activeTab;
          return (
            <Pressable
              key={tab.key}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => router.replace(tab.path)}
              style={({ pressed }) => [
                styles.tab,
                selected && styles.selectedTab,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.tabText, selected && styles.selectedText]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tabBar: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    gap: 4,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    paddingHorizontal: 4,
  },
  selectedTab: { backgroundColor: colors.primaryTint },
  tabText: { color: colors.muted, fontSize: 12, fontWeight: '600', textAlign: 'center' },
  selectedText: { color: colors.primaryDark, fontWeight: '700' },
  pressed: { opacity: 0.72 },
});
