import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useStripe } from '@stripe/stripe-react-native';
import { httpsCallable } from 'firebase/functions';
import { doc, onSnapshot } from 'firebase/firestore';
import { functions, db } from '../lib/firebase';
import { useCart } from '../context/cart';
import { getPharmacies, type Pharmacy } from '../lib/pharmacies';
import {
  AnimatedButton,
  MediFlowShell,
  PageHeading,
  PageScroll,
  SectionTitle,
  Surface,
  uiStyles,
} from '../components/medi-flow-ui';
import { colors } from '../components/medi-flow-theme';

type CheckoutItem = { id: string; name: string; category: string; quantity: number };

const FALLBACK_PHARMACY_ID = '7JzWjTN3eojXFOxwNpAw';
const PAYMENT_PENDING_MESSAGE = 'Payment submitted. Waiting for server confirmation…';

function parseCart(rawCart: string, productId?: string, productName?: string): CheckoutItem[] {
  if (!rawCart) {
    return productId
      ? [{ id: productId, name: productName || 'Selected product', category: 'Product', quantity: 1 }]
      : [];
  }
  try {
    const parsed: unknown = JSON.parse(rawCart);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry): CheckoutItem[] => {
      if (!entry || typeof entry !== 'object') return [];
      const item = entry as Record<string, unknown>;
      if (
        typeof item.id !== 'string' ||
        typeof item.name !== 'string' ||
        typeof item.category !== 'string' ||
        typeof item.quantity !== 'number' ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1
      ) {
        return [];
      }
      return [{ id: item.id, name: item.name, category: item.category, quantity: item.quantity }];
    });
  } catch {
    return [];
  }
}

export default function CheckoutScreen() {
  const { pharmacyId, pharmacyName, cart, productId, productName } =
    useLocalSearchParams<{
      pharmacyId?: string;
      pharmacyName?: string;
      cart?: string;
      productId?: string;
      productName?: string;
    }>();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const { items: cartItems } = useCart();
  const [loading, setLoading] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderStatus, setOrderStatus] = useState<string | null>(null);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState(
    typeof pharmacyId === 'string' ? pharmacyId : FALLBACK_PHARMACY_ID
  );
  const [pharmacyLoading, setPharmacyLoading] = useState(true);
  const [pharmacyError, setPharmacyError] = useState('');
  const routeItems = useMemo(
    () => parseCart(
      typeof cart === 'string' ? cart : '',
      typeof productId === 'string' ? productId : undefined,
      typeof productName === 'string' ? productName : undefined
    ),
    [cart, productId, productName]
  );
  const items = routeItems.length > 0 ? routeItems : cartItems;
  const selectedPharmacy = pharmacies.find((pharmacy) => pharmacy.id === selectedPharmacyId);
  const resolvedPharmacyName = selectedPharmacy?.name ||
    (selectedPharmacyId === FALLBACK_PHARMACY_ID
      ? 'Fallback pharmacy'
      : typeof pharmacyName === 'string'
        ? pharmacyName
        : '');

  useEffect(() => {
    let active = true;
    getPharmacies()
      .then((result) => {
        if (!active) return;
        setPharmacies(result);
        if (result.length === 0) {
          setSelectedPharmacyId(FALLBACK_PHARMACY_ID);
          setPharmacyError(
            `No pharmacies were returned. Using fallback pharmacy ${FALLBACK_PHARMACY_ID}.`
          );
          return;
        }
        setSelectedPharmacyId((current) => {
          const routePharmacyExists =
            typeof pharmacyId === 'string' && result.some((pharmacy) => pharmacy.id === pharmacyId);
          return routePharmacyExists ? pharmacyId : result[0].id;
        });
        setPharmacyError('');
      })
      .catch((error: unknown) => {
        if (active) {
          const details = error instanceof Error ? error.message : 'Could not load pharmacies.';
          setSelectedPharmacyId(FALLBACK_PHARMACY_ID);
          setPharmacyError(
            `${details} Using fallback pharmacy ${FALLBACK_PHARMACY_ID}.`
          );
        }
      })
      .finally(() => {
        if (active) setPharmacyLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pharmacyId]);

  useEffect(() => {
    if (!orderId) return;
    return onSnapshot(
      doc(db, 'orders', orderId),
      (snapshot) => {
        if (snapshot.exists()) setOrderStatus(String(snapshot.data().status ?? 'pending'));
      },
      (error) => setPharmacyError(`Could not check payment status: ${error.message}`)
    );
  }, [orderId]);

  const handlePayDelivery = async () => {
    if (!selectedPharmacyId) return;
    setLoading(true);
    setPharmacyError('');
    try {
      const createPayment = httpsCallable<
        { pharmacyId: string },
        { orderId: string; clientSecret: string }
      >(functions, 'createDeliveryPayment');
      const response = await createPayment({ pharmacyId: selectedPharmacyId });
      const { orderId: newOrderId, clientSecret } = response.data;
      setOrderId(newOrderId);

      const { error: initError } = await initPaymentSheet({
        merchantDisplayName: 'MediFlow Malta',
        paymentIntentClientSecret: clientSecret,
        returnURL: 'applipharmaciev2://stripe-redirect',
      });
      if (initError) {
        setPharmacyError(`Stripe: ${initError.message}`);
        return;
      }

      const { error: paymentError } = await presentPaymentSheet();
      if (paymentError && paymentError.code !== 'Canceled') {
        setPharmacyError(`Payment failed: ${paymentError.message}`);
      } else if (!paymentError) {
        setPharmacyError(PAYMENT_PENDING_MESSAGE);
      }
    } catch (error) {
      setPharmacyError(error instanceof Error ? error.message : 'Could not prepare the payment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <MediFlowShell>
      <PageScroll>
        <PageHeading
          eyebrow="MediFlow"
          title="Checkout"
        />
        {items.length > 0 ? (
          <Surface style={styles.compactCard}>
            <SectionTitle>Your basket</SectionTitle>
            {items.map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <View style={styles.itemText}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={uiStyles.small}>{item.category}</Text>
                </View>
                <Text style={styles.quantity}>× {item.quantity}</Text>
              </View>
            ))}
            <Text style={styles.paymentNotice}>Stripe currently charges the €2.50 delivery fee only.</Text>
          </Surface>
        ) : (
          <Surface style={styles.compactCard}>
            <SectionTitle>Your basket is empty</SectionTitle>
            <Text style={uiStyles.label}>Add OTC or supply items from the Store to see them here.</Text>
          </Surface>
        )}

        <Surface style={styles.compactCard}>
          <SectionTitle>Delivery pharmacy</SectionTitle>
          {pharmacyLoading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : pharmacies.length === 0 ? (
            <Text style={uiStyles.label}>
              Using fallback pharmacy reference {FALLBACK_PHARMACY_ID}.
            </Text>
          ) : (
            pharmacies.map((pharmacy) => {
              const selected = pharmacy.id === selectedPharmacyId;
              return (
                <AnimatedButton
                  key={pharmacy.id}
                  title={pharmacy.name}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => setSelectedPharmacyId(pharmacy.id)}
                  variant="plain"
                  style={[styles.pharmacyOption, selected && styles.selectedPharmacy]}
                >
                  <View style={styles.radioOuter}>
                    {selected ? <View style={styles.radioInner} /> : null}
                  </View>
                  <View style={styles.pharmacyText}>
                    <Text style={styles.itemName}>{pharmacy.name}</Text>
                    <Text style={uiStyles.small}>{pharmacy.locality}</Text>
                  </View>
                </AnimatedButton>
              );
            })
          )}
        </Surface>

        <Surface style={[styles.compactCard, styles.feeCard]}>
          <View style={styles.feeRow}>
            <Text style={styles.feeTitle}>Delivery fee</Text>
            <Text style={styles.feeAmount}>€2.50</Text>
          </View>
          <Text style={uiStyles.small}>
            {resolvedPharmacyName ? `${resolvedPharmacyName} · ` : ''}Fixed by the server.
          </Text>
        </Surface>

        {pharmacyError && !(orderStatus === 'paid' && pharmacyError === PAYMENT_PENDING_MESSAGE) ? (
          <Text
            accessibilityRole={pharmacyError === PAYMENT_PENDING_MESSAGE ? undefined : 'alert'}
            style={pharmacyError === PAYMENT_PENDING_MESSAGE ? styles.info : styles.error}
          >
            {pharmacyError}
          </Text>
        ) : null}
        <AnimatedButton
          title={loading ? 'Preparing secure payment…' : 'Pay delivery fee · €2.50'}
          onPress={handlePayDelivery}
          disabled={loading || pharmacyLoading || !selectedPharmacyId}
        />

        {orderId ? (
          <Surface style={styles.statusCard}>
            <Text style={styles.statusTitle}>Order {orderId}</Text>
            <Text style={styles.statusValue}>
              {orderStatus === 'paid' ? 'Payment confirmed' : 'Waiting for server confirmation'}
            </Text>
          </Surface>
        ) : null}
      </PageScroll>
    </MediFlowShell>
  );
}

const styles = StyleSheet.create({
  compactCard: { padding: 16, gap: 10 },
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  itemText: { flex: 1, gap: 3 },
  itemName: { color: colors.text, fontSize: 16, fontWeight: '700' },
  quantity: { color: colors.text, fontSize: 15, fontWeight: '700' },
  paymentNotice: { color: colors.muted, fontSize: 13, lineHeight: 19, paddingTop: 4 },
  info: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  pharmacyOption: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 12,
  },
  selectedPharmacy: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  pharmacyText: { flex: 1, gap: 2 },
  feeCard: { gap: 6 },
  feeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  feeTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  feeAmount: { color: colors.primaryDark, fontSize: 19, fontWeight: '800' },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  statusCard: { backgroundColor: colors.primaryTint, borderColor: colors.primaryTint },
  statusTitle: { color: colors.muted, fontSize: 12 },
  statusValue: { color: colors.primaryDark, fontSize: 16, fontWeight: '700' },
});
