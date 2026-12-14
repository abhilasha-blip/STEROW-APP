import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import AppText from '@/components/AppText';
import LinkButton from '@/components/LinkButton';
import OutlineButton from '@/components/OutlineButton';
import TextField from '@/components/TextField';
import { strings } from '@/constants/strings';
import { useBookableVehicles, useLatestOdometer, useOpenBookingVehicles } from '@/hooks/booking/useBookingData';
import type { BookServiceStackScreenProps } from '@/navigation/types';
import { useBookingWizardStore } from '@/store/bookingWizardStore';
import { badgeColors } from '@/screens/app/bookings/components/BookingStatusBadge';
import { useTheme, useThemedStyles, type ColorToken, type Theme } from '@/theme';
import { formatKm, validateOdometer } from '@/utils/booking/odometer';
import { canContinueVehicle } from '@/utils/booking/rules';
import BookingLayout, { useRevealOnFocus } from './components/BookingLayout';
import SectionHeading from './components/SectionHeading';
import SelectableCard from './components/SelectableCard';
import SelectionIndicator from './components/SelectionIndicator';

const t = strings.bookService.vehicle;
const CAR = require('@/assets/images/dashboard/vehicle-car.jpg');

/**
 * Step 1 – Choose Vehicle (step1.svg; data and rules from the web): active vehicles the user may book
 * (`my_bookable_vehicles`), "Add another vehicle" (the My Vehicles add flow; the new one is selected), then
 * the current odometer: required, whole, ≥ the previous reading (`vehicle_latest_odometer`).
 */
export default function ChooseVehicleScreen({ navigation }: BookServiceStackScreenProps<'BookVehicle'>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const vehicles = useBookableVehicles();
  const vehicleId = useBookingWizardStore(s => s.vehicleId);
  const odometer = useBookingWizardStore(s => s.odometer);
  const { setVehicle, preselectVehicle, setOdometer } = useBookingWizardStore.getState();
  const list = React.useMemo(() => vehicles.data ?? [], [vehicles.data]);
  const ids = React.useMemo(() => list.map(v => v.id), [list]);
  // A vehicle with a booking in process can't be chosen (re-checked again on submit).
  const { inProcess, checked } = useOpenBookingVehicles(ids);
  const [blockedTap, setBlockedTap] = React.useState<string | null>(null);
  const selected = list.find(v => v.id === vehicleId && !inProcess.has(v.id)) ?? null;
  const previous = useLatestOdometer(selected?.id ?? null);
  const touched = useRef(false);
  const [showError, setShowError] = React.useState(false);

  // A single vehicle is preselected (the new one after "Add another vehicle" is set by that flow).
  useEffect(() => {
    if (!selected && checked && list.length === 1 && !inProcess.has(list[0].id)) {
      preselectVehicle(list[0].id);
    }
  }, [selected, checked, list, inProcess, preselectVehicle]);

  // A failed refetch keeps the last reading: use it whenever there is one.
  const loaded = previous.data !== undefined;
  const prev = previous.data ?? null;
  const error = selected && loaded ? validateOdometer(odometer, prev) : null;
  const canNext = canContinueVehicle({ vehicleId: selected?.id ?? null, odometer }, prev, loaded);
  const reveal = useRevealOnFocus();
  const odometerRef = useRef<React.ComponentRef<typeof TextField>>(null);

  return (
    <BookingLayout
      testID="book-vehicle"
      step={1}
      onBack={() => navigation.goBack()}
      onPrimary={() => (canNext ? navigation.navigate('BookServices') : setShowError(true))}
      primaryDisabled={!canNext}
      showBackLink={false}
    >
      <SectionHeading title={t.title} subtitle={t.subtitle} />
      <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel={t.title}>
        {vehicles.isLoading ? (
          <ActivityIndicator testID="book-vehicle-loading" color={colors.input.lightSpinner} style={styles.state} />
        ) : vehicles.isError && !vehicles.data ? (
          <View testID="book-vehicle-error" style={styles.state}>
            <AppText variant="body" color="booking.subtitle">
              {t.error}
            </AppText>
            <LinkButton label={t.retry} onPress={() => vehicles.refetch()} />
          </View>
        ) : list.length === 0 ? (
          <View testID="book-vehicle-empty" style={styles.state}>
            <AppText variant="sectionTitleSmall" color="booking.text">
              {t.emptyTitle}
            </AppText>
          </View>
        ) : (
          list.map(v => {
            const isSelected = v.id === selected?.id;
            const busy = inProcess.has(v.id);
            return (
              <SelectableCard
                key={v.id}
                testID={`book-vehicle-${v.id}`}
                role="radio"
                selected={isSelected}
                onPress={() => (busy ? setBlockedTap(v.id) : (setBlockedTap(null), setVehicle(v.id)))}
                accessibilityLabel={busy ? `${v.name}, ${v.vehicleNumber}, ${t.inProcessBadge}` : `${v.name}, ${v.vehicleNumber}`}
                unavailable={busy}
                accessibilityHint={busy ? t.inProcessMessage : undefined}
                style={styles.card}
              >
                <View style={styles.imageBox}>
                  <Image source={CAR} style={styles.image} resizeMode="cover" />
                </View>
                <View style={styles.text}>
                  <AppText variant="cardTitle" color="booking.title" numberOfLines={1}>
                    {v.name || v.vehicleNumber}
                  </AppText>
                  <AppText variant="rowSubtitle" color="booking.meta" numberOfLines={1} style={styles.number}>
                    {v.vehicleNumber}
                  </AppText>
                  {busy && (
                    <View testID={`book-vehicle-${v.id}-in-process`} style={[styles.badge, { backgroundColor: colors.booking[BUSY.bg] }]}>
                      <View style={[styles.badgeDot, { backgroundColor: colors.booking[BUSY.dot] }]} />
                      <AppText variant="tinyStrong" color={`booking.${BUSY.text}` as ColorToken}>
                        {t.inProcessBadge}
                      </AppText>
                    </View>
                  )}
                </View>
                {!busy && <SelectionIndicator kind="radio" selected={isSelected} testID={`book-vehicle-${v.id}-radio`} />}
              </SelectableCard>
            );
          })
        )}
        {!!blockedTap && inProcess.has(blockedTap) && (
          <AppText testID="book-vehicle-in-process-message" variant="hint" color="status.error" accessibilityRole="alert" accessibilityLiveRegion="polite">
            {t.inProcessMessage}
          </AppText>
        )}
        {!vehicles.isLoading && !vehicles.isError && (
          <OutlineButton
            testID="book-vehicle-add"
            label={t.addVehicle}
            onPress={() => navigation.getParent()?.navigate('AddVehicle', { selectForBooking: true })}
            style={styles.add}
          />
        )}
      </View>

      {selected && (
        <View testID="book-odometer" style={styles.odometer}>
          <TextField
            ref={odometerRef}
            testID="book-odometer-input"
            variant="light"
            label={t.odometerLabel}
            placeholder={t.odometerPlaceholder}
            value={odometer}
            onChangeText={text => {
              touched.current = true;
              setOdometer(text);
            }}
            onBlur={() => touched.current && setShowError(true)}
            onFocus={() => reveal(odometerRef.current as never)}
            keyboardType="number-pad"
            returnKeyType="done"
            maxLength={9}
            error={showError && error ? error : undefined}
          />
          <AppText testID="book-odometer-previous" variant="hint" color="booking.subtitle" style={styles.previous}>
            {loaded ? t.previousReading(formatKm(prev ?? 0)) : previous.isError ? t.error : t.previousLoading}
          </AppText>
          <AppText variant="hint" color="booking.subtitle" style={styles.previous}>
            {t.changeHint}
          </AppText>
        </View>
      )}
    </BookingLayout>
  );
}

/* step1.svg: cards 354×94 (r12) 8pt apart, 16pt under the subtitle; photo 96×64 (r12) 17pt in; text 12pt
 * after it; radio 17pt from the right edge. */
/** The "Booking in process" pill uses the My Bookings "in progress" badge colours. */
const BUSY = badgeColors('progress');

const makeStyles = ({ radius }: Theme) =>
  StyleSheet.create({
    badge: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 4, marginTop: 6, height: 22, paddingHorizontal: 8, borderRadius: radius.pill },
    badgeDot: { width: 6, height: 6, borderRadius: 3 },
    list: { marginTop: 20, gap: 8 },
    card: { flexDirection: 'row', alignItems: 'center', minHeight: 94, paddingLeft: 16, paddingRight: 16 },
    imageBox: { width: 96, height: 64, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
    image: { width: 124, height: 124 },
    text: { flex: 1, marginLeft: 12, marginRight: 8 },
    number: { marginTop: 6 },
    state: { marginTop: 24, alignItems: 'center' },
    add: { marginTop: 12, alignSelf: 'stretch' },
    odometer: { marginTop: 24 },
    previous: { marginTop: 6, marginLeft: 16 },
  });
