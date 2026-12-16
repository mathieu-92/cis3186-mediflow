import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { collection, onSnapshot } from 'firebase/firestore';
import { useCart } from '../context/cart';
import { db } from '../lib/firebase';
import {
  MediFlowButton,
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

function isPrescription(category: string) {
  return category.toLowerCase().includes('prescription');
}

export default function StoreScreen() {
  const router = useRouter();
  const { productId, productName } = useLocalSearchParams<{ productId?: string; productName?: string }>();
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [filterOverride, setFilterOverride] = useState<CatalogFilter | null>(null);
  const { items: cart, addItem } = useCart();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const selectedProductId = typeof productId === 'string' ? productId : '';
  const selectedProductName = typeof productName === 'string' ? productName : '';
  const selectedCatalogItem = items.find((item) => item.id === selectedProductId);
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
      setItems(next);
      setLoading(false);
    },
    (snapshotError) => {
      setError(`Could not load the catalog: ${snapshotError.message}`);
      setLoading(false);
    }
  ));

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
    <MediFlowShell activeTab="store">
      <PageScroll>
        <PageHeading
          eyebrow="MediFlow"
          title="Store"
          description="Everyday care, essentials and pharmacy supplies."
        />
        <View style={styles.filterRow} accessibilityRole="tablist">
          {([
            { key: 'otc', label: 'OTC / Supplies' },
            { key: 'prescription', label: 'Prescription' },
          ] as const).map((option) => {
            const selected = filter === option.key;
            return (
              <Pressable
                key={option.key}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setFilterOverride(option.key)}
                style={[uiStyles.chip, selected && uiStyles.chipSelected, styles.filterChip]}
              >
                <Text style={[styles.filterText, selected && styles.selectedFilterText]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
        {selectedProductId ? (
          <Surface style={styles.selectionBanner}>
            <Text style={styles.selectionTitle}>Replenishment item</Text>
            <Text style={uiStyles.label}>
              {selectedCatalogItem
                ? `${selectedCatalogItem.name} is selected from your treatment plan.`
                : loading
                  ? 'Finding the linked item in the catalog…'
                  : `${selectedProductName || 'The linked product'} is not available in the catalog.`}
            </Text>
          </Surface>
        ) : null}
        {notice && !selectedProductId ? <Text style={styles.notice}>{notice}</Text> : null}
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
          visibleItems.map((item) => (
            <Surface
              key={item.id}
              style={[
                styles.productCard,
                item.id === selectedProductId && styles.selectedProductCard,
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
                <MediFlowButton
                  title="Add to Checkout"
                  onPress={() => addToCart(item)}
                  variant={item.id === selectedProductId ? 'primary' : 'secondary'}
                />
              )}
            </Surface>
          ))
        )}
        {cartCount > 0 ? (
          <Surface style={styles.cartSummary}>
            <View style={styles.cartText}>
              <Text style={styles.cartTitle}>Checkout basket</Text>
              <Text style={uiStyles.label}>{cartCount} item{cartCount === 1 ? '' : 's'} added</Text>
            </View>
            <MediFlowButton title="Continue to Checkout" onPress={openCheckout} />
          </Surface>
        ) : null}
      </PageScroll>
    </MediFlowShell>
  );
}

const styles = StyleSheet.create({
  filterRow: { flexDirection: 'row', gap: 10 },
  filterChip: { flex: 1, paddingHorizontal: 10 },
  filterText: { color: colors.muted, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  selectedFilterText: { color: colors.primaryDark },
  selectionBanner: { backgroundColor: colors.primaryTint, borderColor: colors.primaryTint },
  selectionTitle: { color: colors.primaryDark, fontSize: 15, fontWeight: '700' },
  notice: { color: colors.primaryDark, fontSize: 14, lineHeight: 20 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  emptyTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  productCard: { gap: 12 },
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
  cartSummary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  cartText: { flex: 1, minWidth: 120, gap: 4 },
  cartTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
});
