import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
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

type AppointmentBooking = {
  id: string;
  specialty: string;
  appointmentDate: string;
  timeSlot: string;
  status: string;
};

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

function formatAppointmentDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
}

export default function BookingScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [specialty, setSpecialty] = useState<(typeof specialties)[number]>(specialties[0]);
  const [date, setDate] = useState(dateOptions[0].value);
  const [timeSlot, setTimeSlot] = useState(timeSlots[0]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [bookingSent, setBookingSent] = useState(false);
  const [bookings, setBookings] = useState<AppointmentBooking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState('');
  const [deleteBookingError, setDeleteBookingError] = useState('');
  const [deletingBookingId, setDeletingBookingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      query(collection(db, 'orders_bookings'), where('uid', '==', user.uid)),
      (snapshot) => {
        const next = snapshot.docs.map((booking): AppointmentBooking => {
          const data = booking.data();
          return {
            id: booking.id,
            specialty: String(data.specialty ?? 'Appointment'),
            appointmentDate: String(data.appointmentDate ?? ''),
            timeSlot: String(data.timeSlot ?? ''),
            status: String(data.status ?? 'requested'),
          };
        });
        next.sort(
          (a, b) =>
            a.appointmentDate.localeCompare(b.appointmentDate) ||
            a.timeSlot.localeCompare(b.timeSlot)
        );
        setBookings(next);
        setBookingsError('');
        setBookingsLoading(false);
      },
      (snapshotError) => {
        setBookingsError(`Could not load bookings: ${snapshotError.message}`);
        setBookingsLoading(false);
      }
    );
  }, [user]);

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
      setBookingSent(true);
    } catch (bookingError) {
      setError(bookingError instanceof Error ? bookingError.message : 'Could not save your booking.');
    } finally {
      setSaving(false);
    }
  };

  const deleteBooking = async (bookingId: string) => {
    setDeletingBookingId(bookingId);
    setDeleteBookingError('');
    try {
      await deleteDoc(doc(db, 'orders_bookings', bookingId));
    } catch (deleteError) {
      const details =
        deleteError instanceof Error
          ? deleteError.message
          : 'Check your Firestore permissions and try again.';
      setDeleteBookingError(`Could not delete booking: ${details}`);
    } finally {
      setDeletingBookingId(null);
    }
  };

  const confirmDeleteBooking = (bookingId: string) => {
    Alert.alert(
      'Cancel booking?',
      'This booking will be deleted from your list.',
      [
        { text: 'Keep booking', style: 'cancel' },
        {
          text: 'Delete booking',
          style: 'destructive',
          onPress: () => {
            void deleteBooking(bookingId);
          },
        },
      ]
    );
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

        {message ? (
          <Surface style={styles.confirmationCard}>
            <Ionicons name="checkmark-circle" size={21} color={colors.primary} />
            <Text accessibilityRole="status" style={styles.success}>{message}</Text>
          </Surface>
        ) : null}
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <SectionTitle>My bookings</SectionTitle>
        {bookingsError ? (
          <Text accessibilityRole="alert" style={styles.error}>{bookingsError}</Text>
        ) : bookingsLoading ? (
          <Text style={uiStyles.small}>Loading bookings…</Text>
        ) : bookings.length === 0 ? (
          <Text style={uiStyles.small}>No bookings yet.</Text>
        ) : (
          bookings.map((booking) => {
            const normalizedStatus = booking.status.toLowerCase();
            const isConfirmed = normalizedStatus === 'confirmed';
            const isPending = normalizedStatus === 'requested' || normalizedStatus === 'pending';
            const statusLabel = isPending
              ? 'Pending'
              : booking.status.charAt(0).toUpperCase() + booking.status.slice(1);

            return (
              <Surface key={booking.id} style={styles.bookingCard}>
                <View style={styles.bookingTop}>
                  <View style={styles.bookingDetails}>
                    <Text style={styles.bookingSpecialty}>{booking.specialty}</Text>
                    <Text style={uiStyles.small}>
                      {formatAppointmentDate(booking.appointmentDate)} · {booking.timeSlot}
                    </Text>
                    <Text style={styles.bookingReference}>Ref {booking.id}</Text>
                  </View>
                  <View style={styles.bookingActions}>
                    <View
                      style={[
                        styles.statusBadge,
                        isConfirmed ? styles.confirmedBadge : isPending ? styles.pendingBadge : styles.otherBadge,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          isConfirmed
                            ? styles.confirmedBadgeText
                            : isPending
                              ? styles.pendingBadgeText
                              : styles.otherBadgeText,
                        ]}
                      >
                        {statusLabel}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        deletingBookingId === booking.id
                          ? 'Deleting booking'
                          : `Delete booking ${booking.id}`
                      }
                      disabled={deletingBookingId !== null}
                      onPress={() => confirmDeleteBooking(booking.id)}
                      style={[
                        styles.deleteBookingButton,
                        deletingBookingId === booking.id && styles.deletingBookingButton,
                      ]}
                    >
                      <Ionicons name="trash-outline" size={18} color="#FF453A" />
                    </Pressable>
                  </View>
                </View>
              </Surface>
            );
          })
        )}
        {deleteBookingError ? (
          <Text accessibilityRole="alert" style={styles.error}>{deleteBookingError}</Text>
        ) : null}
        {!bookingsLoading && bookings.length > 0 ? <View style={styles.bookingsBottomSpace} /> : null}
      </PageScroll>
      <View style={[styles.confirmFooter, { bottom: Math.max(insets.bottom, 12) + 82 }]}>
        <AnimatedButton
          title={saving ? 'Sending request…' : bookingSent ? 'Booking request sent' : 'Confirm Booking'}
          onPress={bookAppointment}
          disabled={saving || !user || bookingSent}
          style={styles.confirmButton}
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
  confirmationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(48,209,88,0.28)',
    padding: 14,
  },
  success: { flex: 1, color: colors.text, fontSize: 14, lineHeight: 20 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  bookingCard: { padding: 16 },
  bookingTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  bookingDetails: { flex: 1, gap: 4 },
  bookingActions: { alignItems: 'flex-end', gap: 10 },
  bookingSpecialty: { color: colors.text, fontSize: 15, fontWeight: '700' },
  bookingReference: { color: colors.muted, fontSize: 11 },
  statusBadge: { alignSelf: 'flex-start', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
  pendingBadge: { backgroundColor: 'rgba(255,159,10,0.14)' },
  pendingBadgeText: { color: '#FF9F0A' },
  confirmedBadge: { backgroundColor: colors.primaryTint },
  confirmedBadgeText: { color: colors.primary },
  otherBadge: { backgroundColor: colors.border },
  otherBadgeText: { color: colors.muted },
  deleteBookingButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: 'rgba(255,69,58,0.12)',
  },
  deletingBookingButton: { opacity: 0.45 },
  bookingsBottomSpace: { height: 20 },
  confirmButton: { borderRadius: 20 },
  confirmFooter: {
    position: 'absolute',
    left: 20,
    right: 20,
  },
});
