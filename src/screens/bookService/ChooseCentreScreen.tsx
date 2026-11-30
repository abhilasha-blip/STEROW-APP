import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Pin from '@/assets/icons/book-service/pin.svg';
import Search from '@/assets/icons/book-service/search.svg';
import AppText from '@/components/AppText';
import LinkButton from '@/components/LinkButton';
import TextField from '@/components/TextField';
import { strings } from '@/constants/strings';
import { useBookableVehicles, useBookingCentres } from '@/hooks/booking/useBookingData';
import { useDeviceLocation } from '@/hooks/booking/useDeviceLocation';
import type { BookServiceStackScreenProps } from '@/navigation/types';
import { qaAutoLocate } from '@/services/location';
import { useBookingWizardStore } from '@/store/bookingWizardStore';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { searchCentres, sortCentres, type CentreSort } from '@/utils/booking/centres';
import BookingLayout from './components/BookingLayout';
import CentreCard from './components/CentreCard';
import BookingSummary from './components/BookingSummary';
import SectionHeading from './components/SectionHeading';
import SelectableCard from './components/SelectableCard';
import SelectionIndicator from './components/SelectionIndicator';

const t = strings.bookService.centre;
const SORTS: CentreSort[] = ['best', 'nearest', 'name'];

/**
 * Step 3 – Choose Service Center (step3.svg look, the web's behaviour): every centre from one call, then
 * on the device: search (name, branch, address, city, pincode), sort Best Match / Nearest / Name, "My
 * Location" (permission → haversine km; centres without coordinates "—"; denied → "Allow location access
 * to see distances." and Best Match). Centres for another make stay, sorted last. Once a centre is chosen,
 * the "Talk to Technician" radio (off by default; tap again to turn it off) → service_bookings
 * .talk_to_technician, for any request type. Then the booking summary.
 */
export default function ChooseCentreScreen({ navigation }: BookServiceStackScreenProps<'BookCentre'>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const centres = useBookingCentres();
  const vehicles = useBookableVehicles();
  const vehicleId = useBookingWizardStore(s => s.vehicleId);
  const centerId = useBookingWizardStore(s => s.centerId);
  const setCentre = useBookingWizardStore(s => s.setCentre);
  const talkToTechnician = useBookingWizardStore(s => s.talkToTechnician);
  const toggleTalkToTechnician = useBookingWizardStore(s => s.toggleTalkToTechnician);
  const make = vehicles.data?.find(v => v.id === vehicleId)?.makeName ?? null;
  const location = useDeviceLocation();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<CentreSort>('best');
  const list = useMemo(
    () => sortCentres(searchCentres(centres.data ?? [], query), sort, location.coords, make),
    [centres.data, query, sort, location.coords, make],
  );
  const chosenVisible = list.some(v => v.centre.branchId === centerId);

  const findMe = async () => {
    const coords = await location.locate();
    if (!coords) {
      setSort(s => (s === 'nearest' ? 'best' : s));
    }
    return coords;
  };

  // DEV screenshots only (inert in release / without -qaLocation).
  useEffect(() => {
    if (__DEV__ && qaAutoLocate()) {
      findMe().then(c => c && setSort('nearest'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once
  }, []);

  return (
    <BookingLayout
      testID="book-centre"
      step={3}
      onBack={() => navigation.goBack()}
      onPrimary={() => navigation.navigate('BookSlot')}
      primaryDisabled={!chosenVisible}
    >
      <SectionHeading title={t.title} subtitle={t.subtitle} />
      <TextField
        testID="centre-search"
        variant="light"
        label={t.searchA11y}
        labelHidden
        value={query}
        onChangeText={setQuery}
        placeholder={t.searchPlaceholder}
        leftIcon={<Search width={24} height={24} color={colors.booking.muted} />}
        autoCorrect={false}
        returnKeyType="search"
        style={styles.search}
      />

      <View style={styles.panel}>
        <View style={styles.foundRow}>
          <AppText testID="centre-found" variant="sectionTitleSmall" color="booking.title" style={styles.found}>
            {t.found(centres.isLoading ? 0 : list.length)}
          </AppText>
          <Pressable
            testID="centre-my-location"
            onPress={findMe}
            disabled={location.status === 'locating'}
            accessibilityRole="button"
            accessibilityState={{ selected: location.status === 'granted', busy: location.status === 'locating' }}
            hitSlop={6}
            style={({ pressed }) => [styles.locationButton, location.status === 'granted' && styles.locationOn, pressed && styles.pressed]}
          >
            {location.status === 'locating' ? (
              <ActivityIndicator size="small" color={colors.booking.link} />
            ) : (
              <Pin width={18} height={18} color={colors.booking.link} />
            )}
            <AppText variant="linkSmall" color="booking.link">
              {t.myLocation}
            </AppText>
          </Pressable>
        </View>
        {(location.status === 'denied' || location.status === 'unavailable') && (
          <AppText testID="centre-location-denied" variant="hint" color="booking.subtitle" style={styles.denied}>
            {t.locationDenied}
          </AppText>
        )}

        <AppText variant="fieldLabel" color="booking.subtitle" style={styles.sortLabel}>
          {t.sortLabel}
        </AppText>
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t.sortA11y}>
          {SORTS.map(key => {
            const active = key === sort;
            return (
              <Pressable
                key={key}
                testID={`centre-sort-${key}`}
                onPress={() =>
                  key === 'nearest' && !location.coords ? findMe().then(c => c && setSort('nearest')) : setSort(key)
                }
                accessibilityRole="radio"
                accessibilityLabel={t.sort[key]}
                accessibilityState={{ checked: active }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <AppText variant="chip" color={active ? 'booking.sortChipActiveText' : 'booking.sortChipText'}>
                  {t.sort[key]}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {centres.isLoading ? (
          <ActivityIndicator testID="centre-loading" color={colors.input.lightSpinner} style={styles.state} />
        ) : centres.isError && !centres.data ? (
          <View testID="centre-error" style={styles.state}>
            <AppText variant="body" color="booking.subtitle">
              {strings.bookService.loadError}
            </AppText>
            <LinkButton label={strings.bookService.retry} onPress={() => centres.refetch()} />
          </View>
        ) : list.length === 0 ? (
          <View testID="centre-empty" style={styles.state}>
            <AppText variant="sectionTitleSmall" color="booking.text">
              {t.emptyTitle}
            </AppText>
            <AppText variant="body" color="booking.subtitle" style={styles.emptyBody}>
              {t.emptyBody}
            </AppText>
            {!!query && <LinkButton testID="centre-clear" label={t.clearSearch} onPress={() => setQuery('')} />}
          </View>
        ) : (
          <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel={t.title}>
            {list.map(v => (
              <CentreCard
                key={v.centre.branchId}
                view={v}
                selected={v.centre.branchId === centerId}
                onSelect={setCentre}
                vehicleMake={make ?? undefined}
              />
            ))}
          </View>
        )}
      </View>

      {chosenVisible && (
        <SelectableCard
          testID="talk-to-technician"
          role="radio"
          selected={talkToTechnician}
          onPress={toggleTalkToTechnician}
          accessibilityLabel={talkToTechnician ? t.talkToTechnicianA11y : t.talkToTechnician}
          style={styles.technician}
        >
          <SelectionIndicator kind="radio" selected={talkToTechnician} testID="talk-to-technician-radio" />
          <AppText variant="rowTitle" color="booking.title" style={styles.technicianLabel}>
            {t.talkToTechnician}
          </AppText>
        </SelectableCard>
      )}

      <BookingSummary />
    </BookingLayout>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    search: { marginTop: 20 },
    panel: { marginTop: 24, padding: 16, borderRadius: radius.md, backgroundColor: colors.booking.card },
    foundRow: { flexDirection: 'row', alignItems: 'center' },
    found: { flex: 1 },
    locationButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      height: 36,
      paddingHorizontal: 12,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.booking.chipBorder,
    },
    locationOn: { borderColor: colors.booking.cardSelectedBorder },
    pressed: { opacity: 0.8 },
    denied: { marginTop: 8 },
    sortLabel: { marginTop: 20 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
    chip: {
      height: 32,
      paddingHorizontal: 16,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.booking.sortChipBorder,
      backgroundColor: colors.booking.sortChip,
      justifyContent: 'center',
    },
    chipActive: { backgroundColor: colors.booking.sortChipActive, borderColor: colors.booking.sortChipActive },
    list: { marginTop: 20, gap: 8 },
    state: { marginVertical: 32, alignItems: 'center' },
    emptyBody: { marginTop: 6, textAlign: 'center' },
    technician: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: 16, marginTop: 16 },
    technicianLabel: { marginLeft: 12, flex: 1 },
  });
