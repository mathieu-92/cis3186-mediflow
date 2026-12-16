import React, { useState, useEffect } from 'react';
import { View, Text, Button, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useStripe } from '@stripe/stripe-react-native';
import { httpsCallable } from 'firebase/functions';
import { doc, onSnapshot } from 'firebase/firestore';
import { functions, db } from '../lib/firebase';

export default function CheckoutScreen() {
  const { pharmacyId, pharmacyName } = useLocalSearchParams<{ pharmacyId: string; pharmacyName: string }>();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderStatus, setOrderStatus] = useState<string | null>(null);

  // Écoute en temps réel la commande dans Firestore (pour détecter la confirmation du webhook)
  useEffect(() => {
    if (!orderId) return;
    const unsubscribe = onSnapshot(
      doc(db, 'orders', orderId),
      (snap) => {
        if (snap.exists()) {
          setOrderStatus(snap.data().status);
        }
      },
      (err) => {
        console.warn('Firestore snapshot error:', err.code);
      }
    );
    return unsubscribe;
  }, [orderId]);

  const handlePayDelivery = async () => {
    if (!pharmacyId) return;
    setLoading(true);
    try {
      // 1. Appel sécurisé à ta Cloud Function
      const createPayment = httpsCallable<
        { pharmacyId: string },
        { orderId: string; clientSecret: string }
      >(functions, 'createDeliveryPayment');

      const response = await createPayment({ pharmacyId });
      const { orderId: newOrderId, clientSecret } = response.data;
      setOrderId(newOrderId);

      // 2. Initialisation de la feuille de paiement Stripe
      const { error: initError } = await initPaymentSheet({
        merchantDisplayName: 'MediFlow Malta',
        paymentIntentClientSecret: clientSecret,
        returnURL: 'applipharmaciev2://stripe-redirect',
      });

      if (initError) {
        Alert.alert('Erreur Stripe', initError.message);
        setLoading(false);
        return;
      }

      // 3. Affichage de la fenêtre de carte bancaire
      const { error: paymentError } = await presentPaymentSheet();

      if (paymentError) {
        if (paymentError.code !== 'Canceled') {
          Alert.alert('Paiement échoué', paymentError.message);
        }
      } else {
        Alert.alert('Succès', 'Paiement envoyé ! En attente de confirmation serveur...');
      }
    } catch (error: any) {
      Alert.alert('Erreur serveur', error.message || 'Impossible de préparer le paiement.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Livraison Express</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Pharmacie sélectionnée :</Text>
        <Text style={styles.value}>{pharmacyName || pharmacyId}</Text>
        <Text style={styles.label}>Frais de livraison (fixés serveur) :</Text>
        <Text style={styles.price}>2,50 €</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#007AFF" />
      ) : (
        <Button title="Payer la livraison (2,50 €)" onPress={handlePayDelivery} />
      )}

      {orderId && (
        <View style={styles.statusBox}>
          <Text style={styles.statusTitle}>Commande : {orderId}</Text>
          <Text style={styles.statusValue}>
            Statut Firestore : {orderStatus === 'paid' ? '✅ PAYÉE (Confirmée par Webhook)' : '⏳ En attente (pending)'}
          </Text>
        </View>
      )}

      <View style={styles.backBtn}>
        <Button title="Retour aux pharmacies" onPress={() => router.back()} color="#666" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#F5F5F5', justifyContent: 'center' },
  header: { fontSize: 24, fontWeight: 'bold', marginBottom: 20, textAlign: 'center' },
  card: { backgroundColor: '#FFF', padding: 20, borderRadius: 12, marginBottom: 25, elevation: 2 },
  label: { fontSize: 14, color: '#666', marginTop: 10 },
  value: { fontSize: 18, fontWeight: 'bold', color: '#000', marginTop: 2 },
  price: { fontSize: 22, fontWeight: 'bold', color: '#2E7D32', marginTop: 2 },
  statusBox: { marginTop: 25, padding: 15, backgroundColor: '#E3F2FD', borderRadius: 10 },
  statusTitle: { fontSize: 12, color: '#555' },
  statusValue: { fontSize: 16, fontWeight: 'bold', marginTop: 5, color: '#0D47A1' },
  backBtn: { marginTop: 30 }
});