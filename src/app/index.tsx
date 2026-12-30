import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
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
  AnimatedButton,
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
  { medicationName: 'Paracetamol', dosage: '500 mg', timeOfDay: 'Morning', remainingDoses: 12, linkedProductId: 'demo-paracetamol-500mg' },
  { medicationName: 'Magnesium', dosage: '200 mg', timeOfDay: 'Evening', remainingDoses: 3, linkedProductId: 'demo-magnesium-200' },
  { medicationName: 'Vitamin D3', dosage: '1000 IU', timeOfDay: 'Afternoon', remainingDoses: 20, linkedProductId: 'demo-vitamin-d3' },
];

function normalizeProductName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export default function MyDayScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [doseFeedback, setDoseFeedback] = useState('');
  const today = localDateKey(new Date());
  const completedDoses = treatments.filter((treatment) => treatment.doseTakenOn === today).length;
  const progressPercent = treatments.length
    ? Math.round((completedDoses / treatments.length) * 100)
    : 0;

  useEffect(() => {
    if (!doseFeedback) return;
    const timer = setTimeout(() => setDoseFeedback(''), 2000);
    return () => clearTimeout(timer);
  }, [doseFeedback]);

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
        setErrorMessage(`Could not load treatments: ${error.message}`);
        setLoading(false);
      }
    );
  }, [user]);

  const takeDose = async (treatment: Treatment) => {
    setBusyId(treatment.id);
    setErrorMessage('');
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
      setDoseFeedback(
        didTake
          ? `${treatment.medicationName} · Dose recorded`
          : 'Today’s dose is already recorded or no doses remain.'
      );
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not update this treatment.');
    } finally {
      setBusyId(null);
    }
  };

  const seedDemoData = async () => {
    if (!user) return;
    setSeeding(true);
    setErrorMessage('');
    try {
      const catalogSnapshot = await getDocs(collection(db, 'catalog_items'));
      const batch = writeBatch(db);
      for (const treatment of demoTreatments) {
        const treatmentRef = doc(collection(db, 'health_treatments'));
        const treatmentName = normalizeProductName(treatment.medicationName);
        const linkedCatalogItem = catalogSnapshot.docs.find((product) => {
          const data = product.data();
          const productName = normalizeProductName(
            String(data.name ?? data.medicationName ?? '')
          );
          return productName === treatmentName || productName.startsWith(treatmentName);
        });
        batch.set(treatmentRef, {
          ...treatment,
          linkedProductId: linkedCatalogItem?.id ?? treatment.linkedProductId,
          uid: user.uid,
          doseTakenOn: null,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not add demo treatments.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSignOut = () => {
    signOut(auth).catch((error) => Alert.alert('Sign out failed', error.message));
  };

  return (
    <MediFlowShell>
      <PageScroll>
        <PageHeading
          eyebrow={new Date().toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
          title="My Day"
          trailing={<AnimatedButton title="Sign out" onPress={handleSignOut} variant="plain" />}
        />
        <Surface style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <View style={styles.summaryTitleGroup}>
              <Text style={styles.summaryEyebrow}>DAILY OVERVIEW</Text>
              <Text style={styles.summaryTitle}>Dose progress</Text>
            </View>
            <View style={styles.scheduleBadge}>
              <Text style={styles.scheduleBadgeText}>
                {loading ? 'Loading' : `${treatments.length} scheduled`}
              </Text>
            </View>
          </View>
          <View style={styles.progressSummary}>
            <View style={styles.progressMetric}>
              <Text style={styles.progressCount}>
                {loading ? '—' : `${completedDoses}/${treatments.length}`}
              </Text>
              <Text style={styles.progressCaption}>doses taken</Text>
            </View>
            <Text style={styles.progressPercent}>
              {loading ? '—' : `${progressPercent}%`}
            </Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
          </View>
        </Surface>
        <View style={styles.sectionHeader}>
          <SectionTitle>Today’s treatments</SectionTitle>
        </View>
        {errorMessage ? <Text accessibilityRole="alert" style={styles.message}>{errorMessage}</Text> : null}
        {doseFeedback ? (
          <View accessibilityRole="status" style={styles.doseFeedback}>
            <Text style={styles.doseFeedbackText}>{doseFeedback}</Text>
          </View>
        ) : null}
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : treatments.length === 0 ? (
          <Surface>
            <Text style={styles.emptyTitle}>Your plan is clear</Text>
            <Text style={uiStyles.label}>Add a few sample treatments to explore MediFlow.</Text>
            <AnimatedButton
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
                  <AnimatedButton
                    title={isTaken ? 'Taken' : 'Take dose'}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isTaken, disabled: isTaken || treatment.remainingDoses <= 0 }}
                    disabled={isTaken || treatment.remainingDoses <= 0 || busyId === treatment.id}
                    onPress={() => takeDose(treatment)}
                    variant={isTaken ? 'primary' : 'secondary'}
                    style={styles.checkButton}
                  />
                </View>
                <View style={styles.doseRow}>
                  {isLow ? (
                    <Text style={styles.lowStockPill}>Low stock · {treatment.remainingDoses} left</Text>
                  ) : (
                    <Text style={uiStyles.small}>
                      {treatment.remainingDoses} dose{treatment.remainingDoses === 1 ? '' : 's'} left
                    </Text>
                  )}
                  {isLow ? (
                    <AnimatedButton
                      title="Replenish"
                      variant="danger"
                      style={styles.replenishButton}
                      onPress={() => router.push({
                        pathname: '/store',
                        params: {
                          productId: treatment.linkedProductId,
                          productName: treatment.medicationName,
                        },
                      })}
                    />
                  ) : null}
                </View>
              </Surface>
            );
          })
        )}
      </PageScroll>
    </MediFlowShell>
  );
}

const styles = StyleSheet.create({
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', marginTop: 2 },
  summaryCard: { padding: 20, gap: 18 },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  summaryTitleGroup: { gap: 4 },
  summaryEyebrow: { color: colors.muted, fontSize: 10, fontWeight: '700', letterSpacing: 1.15 },
  summaryTitle: { color: colors.text, fontSize: 18, fontWeight: '600' },
  scheduleBadge: {
    backgroundColor: colors.infoTint,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  scheduleBadgeText: { color: colors.info, fontSize: 12, fontWeight: '700' },
  progressSummary: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  progressMetric: { flexDirection: 'row', alignItems: 'baseline', gap: 9 },
  progressCount: { color: colors.primary, fontSize: 38, fontWeight: '700', letterSpacing: -1.4 },
  progressCaption: { color: colors.muted, fontSize: 14 },
  progressPercent: { color: colors.primary, fontSize: 18, fontWeight: '700', paddingBottom: 5 },
  progressTrack: { height: 6, backgroundColor: colors.border, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 3 },
  message: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  doseFeedback: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryTint,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  doseFeedbackText: { color: colors.primaryDark, fontSize: 13, fontWeight: '600' },
  emptyTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  treatmentCard: { padding: 16, gap: 12 },
  treatmentTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  treatmentDetails: { flex: 1, gap: 3 },
  medicationName: { color: colors.text, fontSize: 16, fontWeight: '700' },
  checkButton: {
    minWidth: 80,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  doseRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  lowStockPill: {
    color: colors.danger,
    backgroundColor: colors.dangerTint,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
    fontWeight: '600',
  },
  replenishButton: { minHeight: 48, paddingHorizontal: 12, borderRadius: 14 },
});
