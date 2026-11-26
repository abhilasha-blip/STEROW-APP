import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import CheckCircle from '@/assets/icons/check-circle.svg';
import AppText from '@/components/AppText';
import BlockingNotice from '@/components/documents/BlockingNotice';
import LinkButton from '@/components/LinkButton';
import { useToast } from '@/components/Toast';
import { LOGISTICS_MODES, modeHasDrop, modeHasPickup, PAYMENT_PREFERENCES } from '@/constants/bookingEnums';
import { strings } from '@/constants/strings';
import { useBookingCatalogs, useBookingCentres, useBranchSlots } from '@/hooks/booking/useBookingData';
import { useSubmitBooking } from '@/hooks/booking/useSubmitBooking';
import type { BookServiceStackScreenProps, HomeStackParamList } from '@/navigation/types';
import { useAuthStore } from '@/store/auth.store';
import { useBookingWizardStore } from '@/store/bookingWizardStore';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { centreTitle } from '@/utils/booking/centres';
import { canSubmitBooking, slotStepErrors } from '@/utils/booking/rules';
import { parseApiPhone } from '@/utils/phone';
import AddressFields from './components/AddressFields';
import BookingLayout from './components/BookingLayout';
import SectionHeading from './components/SectionHeading';
import SelectionIndicator from './components/SelectionIndicator';

const t = strings.bookService.slot;

function RadioRow({ testID, title, subtitle, selected, onPress }: { testID: string; title: string; subtitle: string; selected: boolean; onPress: () => void }) {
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
}

function CheckRow({ testID, label, checked, onToggle }: { testID: string; label: string; checked: boolean; onToggle: () => void }) {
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
}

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
  const v = useBookingWizardStore();
  const centres = useBookingCentres();
  const centre = centres.data?.find(c => c.branchId === v.centerId) ?? null;
  const slots = useBranchSlots(v.centerId);
  const { packages, services } = useBookingCatalogs();
  const { submit, submitting } = useSubmitBooking({ packages: packages.data ?? [], services: services.data ?? [] });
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
      v.setSlot(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the schedule arrives
  }, [slots.data, slots.days]);

  const errors = useMemo(() => slotStepErrors(v), [v]);
  const ready = canSubmitBooking(v) && !!centre;
  const pickup = modeHasPickup(v.logisticsMode);
  const drop = modeHasDrop(v.logisticsMode);
  // Inline errors once a field has something in it (Submit stays disabled until everything is valid).
  const filled: Record<keyof typeof errors, string> = {
    slot: '',
    pickupText: v.pickup.text,
    pickupPhone: v.pickup.phone,
    dropText: v.drop.text,
    dropPhone: v.drop.phone,
  };
  const shown = (k: keyof typeof errors) => !!errors[k] && (showErrors || filled[k].length > 0);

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
                    onPress={() => !selected && v.setSlot({ date: d.date, start: '', end: '' })}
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
                        onPress={() => v.setSlot({ date: day.date, start: s.start, end: s.end })}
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
              onPress={() => v.setLogisticsMode(m)}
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
              withLocation
              value={v.pickup}
              onChange={v.setPickup}
              textError={shown('pickupText') ? t.addressTooShort : undefined}
              phoneError={shown('pickupPhone') ? t.phoneInvalid : undefined}
            />
          </View>
        )}

        {drop && (
          <View testID="drop-section" style={styles.section}>
            <AppText variant="rowTitle" color="booking.title" style={styles.sectionTitle}>
              {t.dropTitle}
            </AppText>
            {pickup && (
              <CheckRow testID="drop-same" label={t.sameAsPickup} checked={v.drop.sameAsPickup} onToggle={() => v.setDrop({ sameAsPickup: !v.drop.sameAsPickup })} />
            )}
            <CheckRow testID="drop-later" label={t.confirmDropLater} checked={v.drop.confirmLater} onToggle={() => v.setDrop({ confirmLater: !v.drop.confirmLater })} />
            {v.drop.confirmLater ? (
              <AppText testID="drop-later-help" variant="body" color="booking.subtitle" style={styles.help}>
                {t.confirmDropLaterHelp}
              </AppText>
            ) : pickup && v.drop.sameAsPickup ? null : (
              <AddressFields
                testID="drop"
                value={v.drop}
                onChange={patch => v.setDrop({ text: patch.text ?? v.drop.text, phone: patch.phone ?? v.drop.phone })}
                textError={shown('dropText') ? t.addressTooShort : undefined}
                phoneError={shown('dropPhone') ? t.phoneInvalid : undefined}
              />
            )}
          </View>
        )}

        <View style={styles.divider} />
        <SectionHeading title={t.paymentTitle} subtitle={t.paymentSubtitle} />
        <View style={styles.radios} accessibilityRole="radiogroup" accessibilityLabel={t.paymentTitle}>
          {PAYMENT_PREFERENCES.map(p => (
            <RadioRow
              key={p}
              testID={`payment-${p}`}
              title={t.payments[p].title}
              subtitle={t.payments[p].subtitle}
              selected={v.paymentPreference === p}
              onPress={() => v.setPaymentPreference(p)}
            />
          ))}
        </View>
        <AppText variant="hint" color="booking.subtitle" style={styles.note}>
          {t.estimateNote}
        </AppText>
        {!!centre && (
          <AppText testID="slot-centre" variant="hint" color="booking.meta" style={styles.note}>
            {centreTitle(centre)}
          </AppText>
        )}
      </View>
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
