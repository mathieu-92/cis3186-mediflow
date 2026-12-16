import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { useAuth } from '../context/auth';
import { auth, db } from '../lib/firebase';
import {
  MediFlowButton,
  MediFlowShell,
  PageHeading,
  PageScroll,
  SectionTitle,
  Surface,
  uiStyles,
} from '../components/medi-flow-ui';
import { colors } from '../components/medi-flow-theme';

type Treatment = {
  id: string;
  medicationName: string;
  dosage: string;
  timeOfDay: string;
  remainingDoses: number;
  linkedProductId: string;
  doseTakenOn?: string;
};

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const demoTreatments = [
  { medicationName: 'Vitamin C', dosage: '500 mg', timeOfDay: 'Morning', remainingDoses: 12, linkedProductId: 'demo-vitamin-c' },
  { medicationName: 'Magnesium', dosage: '200 mg', timeOfDay: 'Evening', remainingDoses: 3, linkedProductId: 'demo-magnesium' },
  { medicationName: 'Vitamin D', dosage: '1000 IU', timeOfDay: 'Afternoon', remainingDoses: 20, linkedProductId: 'demo-vitamin-d' },
];

export default function MyDayScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [message, setMessage] = useState('');
  const today = localDateKey(new Date());

  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      query(collection(db, 'health_treatments'), where('uid', '==', user.uid)),
      (snapshot) => {
        const next = snapshot.docs.map((item) => ({
          id: item.id,
          medicationName: String(item.data().medicationName ?? 'Medication'),
          dosage: String(item.data().dosage ?? ''),
          timeOfDay: String(item.data().timeOfDay ?? ''),
          remainingDoses: Number(item.data().remainingDoses ?? 0),
          linkedProductId: String(item.data().linkedProductId ?? ''),
          doseTakenOn: typeof item.data().doseTakenOn === 'string' ? item.data().doseTakenOn : undefined,
        }));
        next.sort((a, b) => a.timeOfDay.localeCompare(b.timeOfDay));
        setTreatments(next);
        setLoading(false);
      },
      (error) => {
        setMessage(`Could not load treatments: ${error.message}`);
        setLoading(false);
      }
    );
  }, [user]);

  const takeDose = async (treatment: Treatment) => {
    setBusyId(treatment.id);
    setMessage('');
    try {
      const treatmentRef = doc(db, 'health_treatments', treatment.id);
      const didTake = await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(treatmentRef);
        if (!snapshot.exists()) throw new Error('This treatment no longer exists.');
        const data = snapshot.data();
        if (data.doseTakenOn === today) return false;
        const remaining = Number(data.remainingDoses ?? 0);
        if (remaining <= 0) return false;
        transaction.update(treatmentRef, {
          remainingDoses: remaining - 1,
          doseTakenOn: today,
          updatedAt: serverTimestamp(),
        });
        return true;
      });
      setMessage(didTake ? 'Dose marked as taken.' : 'Today’s dose is already recorded or no doses remain.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not update this treatment.');
    } finally {
      setBusyId(null);
    }
  };

  const seedDemoData = async () => {
    if (!user) return;
    setSeeding(true);
    setMessage('');
    try {
      const catalogSnapshot = await getDocs(collection(db, 'catalog_items'));
      const productIds = catalogSnapshot.docs.map((product) => product.id);
      const batch = writeBatch(db);
      for (const [index, treatment] of demoTreatments.entries()) {
        const treatmentRef = doc(collection(db, 'health_treatments'));
        batch.set(treatmentRef, {
          ...treatment,
          linkedProductId: productIds.length
            ? productIds[index % productIds.length]
            : treatment.linkedProductId,
          uid: user.uid,
          doseTakenOn: null,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not add demo treatments.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSignOut = () => {
    signOut(auth).catch((error) => Alert.alert('Sign out failed', error.message));
  };

  return (
    <MediFlowShell activeTab="index">
      <PageScroll>
        <PageHeading
          eyebrow="MediFlow"
          title="My Day"
          description={user?.email ? `Your daily care plan · ${user.email}` : 'Your daily care plan'}
          trailing={<MediFlowButton title="Sign out" onPress={handleSignOut} variant="secondary" />}
        />
        <View style={styles.sectionHeader}>
          <SectionTitle>Today’s treatments</SectionTitle>
          <Text style={uiStyles.small}>{treatments.length} scheduled</Text>
        </View>
        {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : treatments.length === 0 ? (
          <Surface>
            <Text style={styles.emptyTitle}>Your plan is clear</Text>
            <Text style={uiStyles.label}>Add a few sample treatments to explore MediFlow.</Text>
            <MediFlowButton
              title={seeding ? 'Adding demo treatments…' : 'Seed Demo Data'}
              onPress={seedDemoData}
              disabled={seeding}
            />
          </Surface>
        ) : (
          treatments.map((treatment) => {
            const isTaken = treatment.doseTakenOn === today;
            const isLow = treatment.remainingDoses < 5;
            return (
              <Surface key={treatment.id} style={styles.treatmentCard}>
                <View style={styles.treatmentTop}>
                  <View style={styles.treatmentDetails}>
                    <Text style={styles.medicationName}>{treatment.medicationName}</Text>
                    <Text style={uiStyles.label}>{treatment.dosage} · {treatment.timeOfDay}</Text>
                  </View>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isTaken, disabled: isTaken || treatment.remainingDoses <= 0 }}
                    disabled={isTaken || treatment.remainingDoses <= 0 || busyId === treatment.id}
                    onPress={() => takeDose(treatment)}
                    style={[styles.checkButton, isTaken && styles.checkedButton]}
                  >
                    {busyId === treatment.id ? (
                      <ActivityIndicator color={colors.primary} />
                    ) : (
                      <Text style={[styles.checkText, isTaken && styles.checkedText]}>{isTaken ? 'Taken' : 'Take dose'}</Text>
                    )}
                  </Pressable>
                </View>
                <View style={styles.doseRow}>
                  <Text style={uiStyles.label}>Remaining doses</Text>
                  <Text style={[styles.doseCount, isLow && styles.lowDoseCount]}>{treatment.remainingDoses}</Text>
                </View>
                {isLow ? (
                  <View style={styles.replenishBox}>
                    <View style={styles.replenishTop}>
                      <View style={styles.alertBadge}>
                        <Text style={styles.alertBadgeText}>LOW STOCK</Text>
                      </View>
                      <Text style={styles.lowDoseMessage}>Replenish before you run out</Text>
                    </View>
                    <MediFlowButton
                      title="Replenish Now"
                      variant="danger"
                      onPress={() => router.push({
                        pathname: '/store',
                        params: {
                          productId: treatment.linkedProductId,
                          productName: treatment.medicationName,
                        },
                      })}
                    />
                  </View>
                ) : null}
              </Surface>
            );
          })
        )}
      </PageScroll>
    </MediFlowShell>
  );
}

const styles = StyleSheet.create({
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  message: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  emptyTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  treatmentCard: { gap: 14 },
  treatmentTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  treatmentDetails: { flex: 1, gap: 4 },
  medicationName: { color: colors.text, fontSize: 18, fontWeight: '700' },
  checkButton: {
    minWidth: 90,
    minHeight: 48,
    borderRadius: 16,
    backgroundColor: colors.primaryTint,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  checkedButton: { backgroundColor: colors.primary },
  checkText: { color: colors.primaryDark, fontSize: 13, fontWeight: '700' },
  checkedText: { color: colors.surface },
  doseRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  doseCount: { color: colors.text, fontSize: 18, fontWeight: '700' },
  lowDoseCount: { color: colors.danger },
  replenishBox: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, gap: 10 },
  replenishTop: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  alertBadge: { backgroundColor: colors.dangerTint, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  alertBadgeText: { color: colors.danger, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  lowDoseMessage: { color: colors.danger, fontSize: 14, fontWeight: '600' },
});
