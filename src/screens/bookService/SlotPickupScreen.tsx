import React, { memo, useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import CheckCircle from '@/assets/icons/check-circle.svg';
import AppText from '@/components/AppText';
import BlockingNotice from '@/components/documents/BlockingNotice';
import LinkButton from '@/components/LinkButton';
import { useToast } from '@/components/Toast';
import { LOGISTICS_MODES, modeHasDrop, modeHasPickup } from '@/constants/bookingEnums';
import { strings } from '@/constants/strings';
import { useBookingCatalogs, useBookingCentres, useBranchSlots } from '@/hooks/booking/useBookingData';
import { useSubmitBooking } from '@/hooks/booking/useSubmitBooking';
import type { BookServiceStackScreenProps, HomeStackParamList } from '@/navigation/types';
import { useAuthStore } from '@/store/auth.store';
import { useShallow } from 'zustand/react/shallow';
import { useBookingWizardStore } from '@/store/bookingWizardStore';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { centreTitle } from '@/utils/booking/centres';
import { slotStepErrors, type SlotStepErrors } from '@/utils/booking/rules';
import { parseApiPhone } from '@/utils/phone';
import AddressFields from './components/AddressFields';
import BookingLayout from './components/BookingLayout';
import BookingSummary from './components/BookingSummary';
import SectionHeading from './components/SectionHeading';
import SelectionIndicator from './components/SelectionIndicator';

const t = strings.bookService.slot;

const RadioRow = memo(function RadioRowInner({ testID, title, subtitle, selected, onPress }: { testID: string; title: string; subtitle: string; selected: boolean; onPress: () => void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={`${title}, ${subtitle}`}
      accessibilityState={{ checked: selected }}
      style={[styles.radioRow, selected && styles.radioRowSelected]}
    >
      <SelectionIndicator kind="radio" selected={selected} />
      <View style={styles.radioText}>
        <AppText variant="rowTitle" color="booking.title">
          {title}
        </AppText>
        <AppText variant="rowSubtitle" color="booking.meta">
          {subtitle}
        </AppText>
      </View>
    </Pressable>
  );
});

const CheckRow = memo(function CheckRowInner({ testID, label, checked, onToggle }: { testID: string; label: string; checked: boolean; onToggle: () => void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      testID={testID}
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      style={styles.checkRow}
    >
      <SelectionIndicator kind="checkbox" selected={checked} />
      <AppText variant="body" color="booking.text" style={styles.checkLabel}>
        {label}
      </AppText>
    </Pressable>
  );
});

/**
 * Step 4 – Slot & Pickup/Drop (step4 look; the web's behaviour): the centre's schedule cut into 1-hour
 * slots for the next days (Asia/Kolkata), the four logistics modes, the pickup / drop addresses (Places,
 * current location, textarea, contact number), payment, then "Submit booking" (the 3 inserts). A failure
 * after the booking exists offers "Try again" for the failed call only.
 */
export default function SlotPickupScreen({ navigation }: BookServiceStackScreenProps<'BookSlot'>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const toast = useToast();
  // Only what this step draws, plus derived booleans: never the typed address / phone text, so typing in
  // the address blocks doesn't re-render the step (the old whole-store subscription re-rendered every
  // chip, row and both address blocks on each keystroke).
  const v = useBookingWizardStore(
    useShallow(s => ({
      centerId: s.centerId,
      slotDate: s.slotDate,
      slotStart: s.slotStart,
      logisticsMode: s.logisticsMode,
      sameAsPickup: s.drop.sameAsPickup,
      confirmLater: s.drop.confirmLater,
    })),
  );
  const errors = useBookingWizardStore(useShallow(slotStepErrors));
  const filled = useBookingWizardStore(useShallow(s => ({ pickupText: s.pickup.text.length > 0, dropText: s.drop.text.length > 0 })));
  const { setSlot, setLogisticsMode, setDrop } = useBookingWizardStore.getState();
  const centres = useBookingCentres();
  const centre = centres.data?.find(c => c.branchId === v.centerId) ?? null;
  const slots = useBranchSlots(v.centerId);
  const { services } = useBookingCatalogs();
  const { submit, submitting } = useSubmitBooking({ services: services.data ?? [] });
  const [showErrors, setShowErrors] = useState(false);
  const [partial, setPartial] = useState<string | null>(null);
  const userPhone = useAuthStore(s => s.user?.phone ?? '');

  // Contact numbers start as the user's own (editable).
  useEffect(() => {
    const national = userPhone ? parseApiPhone(userPhone).national : '';
    const s = useBookingWizardStore.getState();
    if (national && !s.pickup.phone) {
      s.setPickup({ phone: national });
    }
    if (national && !s.drop.phone) {
      s.setDrop({ phone: national });
    }
  }, [userPhone]);

  // A stored slot that no longer exists (another day, a new schedule) is dropped.
  const day = slots.days.find(d => d.date === v.slotDate) ?? null;
  useEffect(() => {
    if (slots.data && v.slotDate && v.slotStart && !day?.slots.some(s => s.start === v.slotStart)) {
      setSlot(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the schedule arrives
  }, [slots.data, slots.days]);

  const ready = Object.keys(errors).length === 0 && !!centre;
  const pickup = modeHasPickup(v.logisticsMode);
  const drop = modeHasDrop(v.logisticsMode);
  // Address errors once the textarea has something in it (Submit stays disabled until everything is
  // valid); contact numbers validate themselves on blur / at 10 digits (AddressFields).
  const shown = (k: keyof SlotStepErrors) =>
    !!errors[k] && (showErrors || (k === 'pickupText' && filled.pickupText) || (k === 'dropText' && filled.dropText));
  const toggleSame = useCallback(() => setDrop({ sameAsPickup: !useBookingWizardStore.getState().drop.sameAsPickup }), [setDrop]);
  const toggleLater = useCallback(() => setDrop({ confirmLater: !useBookingWizardStore.getState().drop.confirmLater }), [setDrop]);

  const onSubmit = async () => {
    if (!ready || !centre) {
      setShowErrors(true);
      return;
    }
    const outcome = await submit(centre);
    if (!outcome) {
      return;
    }
    if (outcome.status === 'success') {
      const centreName = centre.vendorName;
      useBookingWizardStore.getState().reset();
      // Replace the flow with Congratulations: Back from there lands on the dashboard, never in the wizard.
      navigation
        .getParent<NativeStackNavigationProp<HomeStackParamList>>()
        ?.reset({ index: 1, routes: [{ name: 'Home' }, { name: 'BookingSuccess', params: { bookingNo: outcome.bookingNo, centreName } }] });
    } else if (outcome.status === 'partial') {
      setPartial(outcome.message);
    } else {
      toast.error(outcome.message);
    }
  };

  return (
    <BookingLayout
      testID="book-slot"
      step={4}
      onBack={() => navigation.goBack()}
      primaryLabel={submitting ? strings.bookService.submitting : strings.bookService.submit}
      onPrimary={onSubmit}
      primaryDisabled={!ready || submitting}
      primaryLoading={submitting}
    >
      <SectionHeading title={t.title} subtitle={t.subtitle} />

      {!!partial && (
        <BlockingNotice
          testID="booking-partial"
          title={strings.bookService.title}
          message={partial}
          actionLabel={strings.bookService.partialRetry}
          onAction={onSubmit}
          style={styles.partial}
        />
      )}

      <View style={styles.card}>
        <SectionHeading title={t.dateTimeTitle} subtitle={t.dateTimeSubtitle} />
        {slots.isLoading || centres.isLoading ? (
          <ActivityIndicator testID="slots-loading" color={colors.input.lightSpinner} style={styles.loading} />
        ) : slots.isError && !slots.data ? (
          <View testID="slots-error" style={styles.state}>
            <AppText variant="body" color="booking.subtitle">
              {strings.bookService.loadError}
            </AppText>
            <LinkButton label={strings.bookService.retry} onPress={() => slots.refetch()} />
          </View>
        ) : slots.days.length === 0 ? (
          <View testID="slots-empty" style={styles.state}>
            <AppText variant="body" color="booking.subtitle" style={styles.center}>
              {t.noSlots}
            </AppText>
            <LinkButton testID="slots-other-centre" label={t.chooseAnotherCentre} onPress={() => navigation.goBack()} />
          </View>
        ) : (
          <>
            <AppText variant="fieldLabel" color="booking.text" style={styles.label}>
              {t.selectDate}
            </AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t.dateA11y}>
              {slots.days.map(d => {
                const selected = d.date === v.slotDate;
                return (
                  <Pressable
                    key={d.date}
                    testID={`date-${d.date}`}
                    onPress={() => !selected && setSlot({ date: d.date, start: '', end: '' })}
                    accessibilityRole="radio"
                    accessibilityLabel={d.label}
                    accessibilityState={{ checked: selected }}
                    style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <AppText variant={selected ? 'chipSelected' : 'chip'} color={selected ? 'booking.chipSelectedText' : 'booking.chipText'}>
                      {d.label}
                    </AppText>
                    {selected && <CheckCircle width={16} height={16} color={colors.booking.controlSelected} style={styles.check} />}
                  </Pressable>
                );
              })}
            </ScrollView>
            {day && (
              <>
                <AppText variant="fieldLabel" color="booking.text" style={styles.label}>
                  {t.selectTime}
                </AppText>
                <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={t.timeA11y}>
                  {day.slots.map(s => {
                    const selected = s.start === v.slotStart;
                    return (
                      <Pressable
                        key={s.start}
                        testID={`slot-${s.start}`}
                        onPress={() => setSlot({ date: day.date, start: s.start, end: s.end })}
                        accessibilityRole="radio"
                        accessibilityLabel={s.label}
                        accessibilityState={{ checked: selected }}
                        style={[styles.chip, selected && styles.chipSelected]}
                      >
                        <AppText variant={selected ? 'chipSelected' : 'chip'} color={selected ? 'booking.chipSelectedText' : 'booking.chipText'}>
                          {s.label}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
            {shown('slot') && (
              <AppText testID="slot-error" variant="error" color="status.errorOnLight" style={styles.error}>
                {t.slotRequired}
              </AppText>
            )}
          </>
        )}

        <View style={styles.divider} />
        <SectionHeading title={t.modeTitle} />
        <View style={styles.radios} accessibilityRole="radiogroup" accessibilityLabel={t.modeTitle}>
          {LOGISTICS_MODES.map(m => (
            <RadioRow
              key={m}
              testID={`mode-${m}`}
              title={t.modes[m].title}
              subtitle={t.modes[m].subtitle}
              selected={v.logisticsMode === m}
              onPress={() => setLogisticsMode(m)}
            />
          ))}
        </View>

        {pickup && (
          <View testID="pickup-section" style={styles.section}>
            <AppText variant="rowTitle" color="booking.title" style={styles.sectionTitle}>
              {t.pickupTitle}
            </AppText>
            <AddressFields
              testID="pickup"
              leg="pickup"
              withLocation
              textError={shown('pickupText') ? t.addressTooShort : undefined}
              showPhoneError={showErrors}
            />
          </View>
        )}

        {drop && (
          <View testID="drop-section" style={styles.section}>
            <AppText variant="rowTitle" color="booking.title" style={styles.sectionTitle}>
              {t.dropTitle}
            </AppText>
            {pickup && (
              <CheckRow testID="drop-same" label={t.sameAsPickup} checked={v.sameAsPickup} onToggle={toggleSame} />
            )}
            <CheckRow testID="drop-later" label={t.confirmDropLater} checked={v.confirmLater} onToggle={toggleLater} />
            {v.confirmLater ? (
              <AppText testID="drop-later-help" variant="body" color="booking.subtitle" style={styles.help}>
                {t.confirmDropLaterHelp}
              </AppText>
            ) : pickup && v.sameAsPickup ? null : (
              <AddressFields
                testID="drop"
                leg="drop"
                withLocation
                textError={shown('dropText') ? t.addressTooShort : undefined}
                showPhoneError={showErrors}
              />
            )}
          </View>
        )}

        <View style={styles.divider} />
        <SectionHeading title={t.paymentTitle} />
        {/* Cash on delivery is the only option: a fixed row, no choice to make. */}
        <View testID="payment-cod" style={styles.paymentRow} accessible accessibilityLabel={t.paymentCod}>
          <AppText variant="body" color="booking.text">
            {t.paymentCod}
          </AppText>
        </View>
        <AppText testID="slot-estimate-note" variant="hint" color="booking.subtitle" style={[styles.note, styles.alignedNote]}>
          {t.estimateNote}
        </AppText>
        {!!centre && (
          <AppText testID="slot-centre" variant="hint" color="booking.meta" style={styles.note}>
            {centreTitle(centre)}
          </AppText>
        )}
      </View>

      <BookingSummary />
    </BookingLayout>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    partial: { marginTop: 16 },
    card: { marginTop: 24, padding: 16, borderRadius: radius.md, backgroundColor: colors.booking.card },
    loading: { marginVertical: 16 },
    state: { marginVertical: 16, alignItems: 'center' },
    center: { textAlign: 'center' },
    label: { marginTop: 20, marginBottom: 10 },
    chips: { gap: 8, paddingRight: 4 },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 40,
      paddingHorizontal: 12,
      borderRadius: radius.field,
      borderWidth: 1,
      borderColor: colors.booking.chipBorder,
      backgroundColor: colors.booking.chip,
    },
    chipSelected: { borderColor: colors.booking.cardSelectedBorder },
    check: { marginLeft: 6 },
    error: { marginTop: 8 },
    divider: { height: 1, backgroundColor: colors.booking.divider, marginVertical: 24 },
    radios: { gap: 8, marginTop: 12 },
    /** The estimate note starts where the Cash on delivery text does (the row's 16 pt inset). */
    alignedNote: { paddingHorizontal: 16 },
    paymentRow: {
      marginTop: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.booking.cardBorder,
      backgroundColor: colors.booking.card,
    },
    radioRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 56,
      paddingHorizontal: 12,
      borderRadius: radius.field,
      borderWidth: 1,
      borderColor: colors.booking.chipBorder,
    },
    radioRowSelected: { borderColor: colors.booking.cardSelectedBorder },
    radioText: { flex: 1, marginLeft: 12 },
    section: { marginTop: 24 },
    sectionTitle: { marginBottom: 8 },
    checkRow: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
    checkLabel: { marginLeft: 12, flex: 1 },
    help: { marginTop: 4 },
    note: { marginTop: 12 },
  });
