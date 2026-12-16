import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../context/auth';
import { db } from '../lib/firebase';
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
    <MediFlowShell activeTab="booking">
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
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setSpecialty(option)}
                  style={[styles.choice, selected && styles.selectedChoice]}
                >
                  <Text style={[styles.choiceText, selected && styles.selectedText]}>{option}</Text>
                </Pressable>
              );
            })}
          </View>
        </Surface>

        <Surface>
          <SectionTitle>Select a date</SectionTitle>
          <View style={styles.dateList}>
            {dateOptions.map((option) => {
              const selected = date === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setDate(option.value)}
                  style={[styles.dateChoice, selected && styles.selectedChoice]}
                >
                  <View style={styles.dateContent}>
                    <Text style={[styles.dateWeekday, selected && styles.selectedText]}>{option.weekday}</Text>
                    <Text style={[styles.dateDay, selected && styles.selectedText]}>{option.day}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Surface>

        <Surface>
          <SectionTitle>Available times</SectionTitle>
          <View style={uiStyles.wrapRow}>
            {timeSlots.map((option) => {
              const selected = timeSlot === option;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setTimeSlot(option)}
                  style={[styles.choice, selected && styles.selectedChoice]}
                >
                  <Text style={[styles.choiceText, selected && styles.selectedText]}>{option}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={uiStyles.small}>Appointments are requested in local time and confirmed by the pharmacy.</Text>
        </Surface>

        {message ? <Text accessibilityRole="alert" style={styles.success}>{message}</Text> : null}
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <MediFlowButton
          title={saving ? 'Sending request…' : 'Request appointment'}
          onPress={bookAppointment}
          disabled={saving || !user}
        />
      </PageScroll>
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
  dateList: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  dateChoice: {
    flex: 1,
    minHeight: 64,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateContent: { alignItems: 'center', gap: 2 },
  dateWeekday: { color: colors.muted, fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  dateDay: { color: colors.text, fontSize: 13, fontWeight: '700' },
  success: { color: colors.primaryDark, fontSize: 14, lineHeight: 20 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
});
