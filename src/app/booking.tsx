import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../context/auth';
import { db } from '../lib/firebase';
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

const specialties = ['Pharmacien conseil', 'Téléconsultation'] as const;
const timeSlots = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00'];

function getDateOptions() {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + index);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return {
      value: `${year}-${month}-${day}`,
      weekday: date.toLocaleDateString(undefined, { weekday: 'short' }),
      day: date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
    };
  });
}

const dateOptions = getDateOptions();

export default function BookingScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [specialty, setSpecialty] = useState<(typeof specialties)[number]>(specialties[0]);
  const [date, setDate] = useState(dateOptions[0].value);
  const [timeSlot, setTimeSlot] = useState(timeSlots[0]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const bookAppointment = async () => {
    if (!user) return;
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const booking = await addDoc(collection(db, 'orders_bookings'), {
        uid: user.uid,
        specialty,
        appointmentDate: date,
        timeSlot,
        status: 'requested',
        createdAt: serverTimestamp(),
      });
      setMessage(`Request sent. Booking reference: ${booking.id}`);
    } catch (bookingError) {
      setError(bookingError instanceof Error ? bookingError.message : 'Could not save your booking.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <MediFlowShell>
      <View style={styles.bookingPage}>
      <PageScroll>
        <PageHeading
          eyebrow="MediFlow"
          title="Booking"
          description="Choose a service and a convenient appointment time."
        />
        <Surface>
          <SectionTitle>Choose a specialty</SectionTitle>
          <View style={uiStyles.wrapRow}>
            {specialties.map((option) => {
              const selected = specialty === option;
              return (
                <AnimatedButton
                  key={option}
                  title={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setSpecialty(option)}
                  variant="plain"
                  style={[styles.choice, selected && styles.selectedChoice]}
                >
                  <Text style={[styles.choiceText, selected && styles.selectedText]}>{option}</Text>
                </AnimatedButton>
              );
            })}
          </View>
        </Surface>

        <Surface>
          <SectionTitle>Select a date</SectionTitle>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dateList}
          >
            {dateOptions.map((option) => {
              const selected = date === option.value;
              return (
                <AnimatedButton
                  key={option.value}
                  title={`${option.weekday} ${option.day}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setDate(option.value)}
                  variant="plain"
                  containerStyle={styles.dateButtonContainer}
                  style={[styles.dateChoice, selected && styles.selectedChoice]}
                >
                  <View style={styles.dateContent}>
                    <Text style={[styles.dateWeekday, selected && styles.selectedText]}>{option.weekday}</Text>
                    <Text style={[styles.dateDay, selected && styles.selectedText]}>{option.day}</Text>
                  </View>
                </AnimatedButton>
              );
            })}
          </ScrollView>
        </Surface>

        <Surface>
          <SectionTitle>Available times</SectionTitle>
          <View style={uiStyles.wrapRow}>
            {timeSlots.map((option) => {
              const selected = timeSlot === option;
              return (
                <AnimatedButton
                  key={option}
                  title={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setTimeSlot(option)}
                  variant="plain"
                  containerStyle={styles.timeButtonContainer}
                  style={[styles.choice, selected && styles.selectedChoice]}
                >
                  <Text style={[styles.choiceText, selected && styles.selectedText]}>{option}</Text>
                </AnimatedButton>
              );
            })}
          </View>
          <Text style={uiStyles.small}>Appointments are requested in local time and confirmed by the pharmacy.</Text>
        </Surface>

        {message ? <Text accessibilityRole="alert" style={styles.success}>{message}</Text> : null}
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      </PageScroll>
      <View style={[styles.confirmFooter, { bottom: Math.max(insets.bottom, 12) + 82 }]}>
        <AnimatedButton
          title={saving ? 'Sending request…' : 'Confirm Booking'}
          onPress={bookAppointment}
          disabled={saving || !user}
        />
      </View>
      </View>
    </MediFlowShell>
  );
}

const styles = StyleSheet.create({
  choice: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  choiceText: { color: colors.text, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  selectedChoice: { backgroundColor: colors.primaryTint, borderColor: colors.primary },
  selectedText: { color: colors.primaryDark },
  bookingPage: { flex: 1 },
  dateList: { flexDirection: 'row', gap: 10, paddingHorizontal: 2 },
  dateButtonContainer: { width: 64 },
  dateChoice: {
    minHeight: 68,
    width: 64,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateContent: { alignItems: 'center', gap: 2 },
  timeButtonContainer: { width: '31%' },
  dateWeekday: { color: colors.muted, fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  dateDay: { color: colors.text, fontSize: 13, fontWeight: '700' },
  success: { color: colors.primaryDark, fontSize: 14, lineHeight: 20 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  confirmFooter: {
    position: 'absolute',
    left: 20,
    right: 20,
    padding: 8,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.82)',
    shadowColor: '#183B38',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
});
