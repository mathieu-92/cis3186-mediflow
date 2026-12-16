import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { collection, onSnapshot } from 'firebase/firestore';
import { useCart } from '../context/cart';
import { db } from '../lib/firebase';
import {
  AnimatedButton,
  MediFlowShell,
  PageHeading,
  PageScroll,
  Surface,
  uiStyles,
} from '../components/medi-flow-ui';
import { colors } from '../components/medi-flow-theme';

type CatalogItem = {
  id: string;
  name: string;
  description: string;
  category: string;
  prescription: boolean;
};

type CatalogFilter = 'otc' | 'prescription';

const demoCatalogItems: CatalogItem[] = [
  { id: 'demo-paracetamol-500mg', name: 'Paracetamol 500mg', description: 'Everyday pain and fever relief.', category: 'OTC', prescription: false },
  { id: 'demo-vitamin-d3', name: 'Vitamin D3', description: 'Daily vitamin D supplement.', category: 'OTC', prescription: false },
  { id: 'demo-vitamin-c-500mg', name: 'Vitamin C 500mg', description: 'Daily vitamin C supplement.', category: 'OTC', prescription: false },
  { id: 'demo-magnesium-200', name: 'Magnesium 200mg', description: 'Daily magnesium supplement.', category: 'OTC', prescription: false },
  { id: 'demo-digital-thermometer', name: 'Digital Thermometer', description: 'Reusable digital temperature monitor.', category: 'Supplies', prescription: false },
  { id: 'demo-amoxicillin', name: 'Amoxicillin Prescription', description: 'Prescription-only item; pharmacist verification required.', category: 'Prescription', prescription: true },
];

function isPrescription(category: string) {
  return category.toLowerCase().includes('prescription');
}

function normalizeProductName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export default function StoreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { productId, productName } = useLocalSearchParams<{ productId?: string; productName?: string }>();
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [filterOverride, setFilterOverride] = useState<CatalogFilter | null>(null);
  const { items: cart, addItem } = useCart();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [segmentWidth, setSegmentWidth] = useState(0);
  const [segmentOffset] = useState(() => new Animated.Value(0));
  const [dismissedTarget, setDismissedTarget] = useState('');
  const selectedProductId = typeof productId === 'string' ? productId : '';
  const selectedProductName = typeof productName === 'string' ? productName : '';
  const normalizedProductName = normalizeProductName(selectedProductName);
  const selectedByName = normalizedProductName
    ? items.find((item) => normalizeProductName(item.name) === normalizedProductName) ??
      items.find((item) => {
        const itemName = normalizeProductName(item.name);
        return itemName.startsWith(normalizedProductName) ||
          normalizedProductName.startsWith(itemName);
      })
    : undefined;
  const selectedCatalogItem = selectedByName ?? items.find((item) => item.id === selectedProductId);
  const targetKey = selectedProductId || selectedProductName;
  const hasProductTarget = targetKey.length > 0;
  const showTargetPill = hasProductTarget && dismissedTarget !== targetKey;
  const filter = filterOverride ?? (selectedCatalogItem?.prescription ? 'prescription' : 'otc');

  useEffect(() => onSnapshot(
    collection(db, 'catalog_items'),
    (snapshot) => {
      const next = snapshot.docs.map((item) => {
        const data = item.data();
        const category = String(data.category ?? data.type ?? 'OTC');
        return {
          id: item.id,
          name: String(data.name ?? data.medicationName ?? 'Product'),
          description: String(data.description ?? ''),
          category,
          prescription: isPrescription(category),
        };
      });
      setItems(next.length ? next : demoCatalogItems);
      setLoading(false);
    },
    (snapshotError) => {
      setError(`Could not load the catalog: ${snapshotError.message}`);
      setLoading(false);
    }
  ));

  useEffect(() => {
    if (!segmentWidth) return;
    Animated.spring(segmentOffset, {
      toValue: filter === 'prescription' ? segmentWidth : 0,
      useNativeDriver: true,
      stiffness: 280,
      damping: 24,
      mass: 0.7,
    }).start();
  }, [filter, segmentOffset, segmentWidth]);

  const visibleItems = useMemo(
    () => items.filter((item) => item.prescription === (filter === 'prescription')),
    [filter, items]
  );
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  const addToCart = (item: CatalogItem) => {
    addItem({ id: item.id, name: item.name, category: item.category });
    setNotice(`${item.name} added to checkout.`);
  };

  const openCheckout = () => {
    router.push({ pathname: '/checkout', params: { cart: JSON.stringify(cart) } });
  };

  return (
    <MediFlowShell>
      <View style={styles.page}>
        <PageScroll>
          <PageHeading eyebrow="MediFlow" title="Store" />
          {showTargetPill ? (
            <View style={styles.targetPill}>
              <Text numberOfLines={1} style={styles.targetText}>
                {selectedCatalogItem
                  ? `Replenishment · ${selectedCatalogItem.name}`
                  : loading
                    ? `Finding ${selectedProductName || 'linked item'}…`
                    : `${selectedProductName || 'Linked product'} unavailable`}
              </Text>
              <AnimatedButton
                title="Dismiss"
                accessibilityLabel="Dismiss replenishment product"
                onPress={() => setDismissedTarget(targetKey)}
                variant="plain"
                style={styles.dismissButton}
              >
                <Ionicons name="close" size={18} color={colors.muted} />
              </AnimatedButton>
            </View>
          ) : null}
          <View
            accessibilityRole="tablist"
            onLayout={(event) => setSegmentWidth((event.nativeEvent.layout.width - 8) / 2)}
            style={styles.segmentTrack}
          >
            {segmentWidth > 0 ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.segmentIndicator,
                  { width: segmentWidth, transform: [{ translateX: segmentOffset }] },
                ]}
              />
            ) : null}
            {([
              { key: 'otc', label: 'OTC / Supplies' },
              { key: 'prescription', label: 'Prescription' },
            ] as const).map((option) => {
              const selected = filter === option.key;
              return (
                <AnimatedButton
                  key={option.key}
                  title={option.label}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => setFilterOverride(option.key)}
                  variant="plain"
                  containerStyle={styles.segmentItem}
                  style={styles.filterChip}
                  textStyle={[styles.filterText, selected && styles.selectedFilterText]}
                />
              );
            })}
          </View>
          {notice && !hasProductTarget ? <Text style={styles.notice}>{notice}</Text> : null}
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          {loading ? (
            <ActivityIndicator size="large" color={colors.primary} />
          ) : visibleItems.length === 0 ? (
            <Surface>
              <Text style={styles.emptyTitle}>
                {filter === 'prescription' ? 'No prescription items listed' : 'No OTC or supply items yet'}
              </Text>
              <Text style={uiStyles.label}>
                {filter === 'prescription'
                  ? 'Prescription items require pharmacist verification before they can be added.'
                  : 'The catalog will appear here when products are available.'}
              </Text>
            </Surface>
          ) : (
            visibleItems.map((item) => {
              const isSelected = item.id === selectedCatalogItem?.id;
              return (
                <Surface
                  key={item.id}
                  style={[
                    styles.productCard,
                    isSelected && styles.selectedProductCard,
                  ]}
                >
                  <View style={styles.productHeading}>
                    <Text style={styles.productName}>{item.name}</Text>
                    <View style={styles.categoryBadge}>
                      <Text style={styles.categoryText}>{item.category}</Text>
                    </View>
                  </View>
                  {item.description ? <Text style={uiStyles.label}>{item.description}</Text> : null}
                  {item.prescription ? (
                    <View style={styles.verificationBadge}>
                      <Text style={styles.verificationText}>Requires Verification</Text>
                    </View>
                  ) : (
                    <AnimatedButton
                      title="Add to cart"
                      onPress={() => addToCart(item)}
                      variant={isSelected ? 'primary' : 'secondary'}
                    />
                  )}
                </Surface>
              );
            })
          )}
        </PageScroll>
        {cartCount > 0 ? (
          <View
            pointerEvents="box-none"
            style={[styles.cartFloat, { bottom: Math.max(insets.bottom, 12) + 78 }]}
          >
            <AnimatedButton
              title={`${cartCount} item${cartCount === 1 ? '' : 's'} · View Checkout`}
              accessibilityLabel={`${cartCount} item${cartCount === 1 ? '' : 's'}. View checkout`}
              onPress={openCheckout}
              variant="plain"
              style={styles.cartBar}
              textStyle={styles.cartBarText}
            >
              <View style={styles.cartBarContent}>
                <Text style={styles.cartBarText}>
                  {cartCount} item{cartCount === 1 ? '' : 's'} · View Checkout
                </Text>
                <Ionicons name="arrow-forward" size={18} color={colors.primaryDark} />
              </View>
            </AnimatedButton>
          </View>
        ) : null}
      </View>
    </MediFlowShell>
  );
}

const styles = StyleSheet.create({
  segmentTrack: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    backgroundColor: '#E8EDF0',
    padding: 4,
  },
  segmentIndicator: {
    position: 'absolute',
    left: 4,
    top: 4,
    bottom: 4,
    borderRadius: 16,
    backgroundColor: colors.surface,
    shadowColor: '#1B3734',
    shadowOpacity: 0.1,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  segmentItem: { flex: 1 },
  filterChip: { minHeight: 52, paddingHorizontal: 8 },
  filterText: { color: colors.muted, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  selectedFilterText: { color: colors.primaryDark },
  page: { flex: 1 },
  targetPill: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#D5EAE5',
    backgroundColor: colors.primaryTint,
    paddingLeft: 14,
    paddingRight: 4,
  },
  targetText: { flex: 1, color: colors.primaryDark, fontSize: 13, fontWeight: '600' },
  dismissButton: { width: 48, minHeight: 48, paddingHorizontal: 10, borderRadius: 24 },
  notice: { color: colors.primaryDark, fontSize: 14, lineHeight: 20 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  emptyTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  productCard: { padding: 16, gap: 10 },
  selectedProductCard: { borderColor: colors.primary, borderWidth: 2 },
  productHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  productName: { flex: 1, color: colors.text, fontSize: 18, fontWeight: '700' },
  categoryBadge: { backgroundColor: colors.background, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  categoryText: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  verificationBadge: {
    alignSelf: 'flex-start',
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#FFF3D6',
    paddingHorizontal: 14,
  },
  verificationText: { color: '#765300', fontSize: 14, fontWeight: '700' },
  cartFloat: { position: 'absolute', left: 20, right: 20, alignItems: 'center' },
  cartBar: {
    minHeight: 54,
    width: '100%',
    borderRadius: 27,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    backgroundColor: 'rgba(255,255,255,0.96)',
    shadowColor: '#183B38',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  cartBarContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  cartBarText: { color: colors.primaryDark, fontSize: 15, fontWeight: '700' },
});
