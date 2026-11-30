import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Pin from '@/assets/icons/book-service/pin.svg';
import Search from '@/assets/icons/book-service/search.svg';
import AppText from '@/components/AppText';
import BufferedTextField, { type BufferedTextFieldHandle } from '@/components/BufferedTextField';
import TextField from '@/components/TextField';
import { strings } from '@/constants/strings';
import { useDeviceLocation } from '@/hooks/booking/useDeviceLocation';
import { usePlacesSearch } from '@/hooks/booking/usePlacesSearch';
import { placesService } from '@/services/placesService';
import { useBookingWizardStore, type PickupState } from '@/store/bookingWizardStore';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { contactDigits, isValidPhone, shouldCommitPhone } from '@/utils/booking/rules';
import { useRevealOnFocus } from './BookingLayout';

const t = strings.bookService.slot;

export type AddressLeg = 'pickup' | 'drop';

/** Writes one leg of the wizard (drop keeps only its text and phone; coordinates belong to pickup). */
function patchLeg(leg: AddressLeg, patch: Partial<PickupState>) {
  const s = useBookingWizardStore.getState();
  if (leg === 'pickup') {
    s.setPickup(patch);
    return;
  }
  const drop: { text?: string; phone?: string } = {};
  if (patch.text !== undefined) {
    drop.text = patch.text;
  }
  if (patch.phone !== undefined) {
    drop.phone = patch.phone;
  }
  s.setDrop(drop);
}

type Props = {
  testID: string;
  leg: AddressLeg;
  /** Places search + "Use my current location" (pickup); drop has the textarea and phone only. */
  withLocation?: boolean;
  disabled?: boolean;
  textError?: string;
  /** Show the contact number's error even before it has been left (after a Submit attempt). */
  showPhoneError?: boolean;
};

/**
 * An address block (web step 4): "Search your location…" (Google Places; hidden without a key), "Use my
 * current location", the Address textarea (filled by a pick, always editable) and the Contact number.
 * Coordinates are kept in the wizard but not sent (the web sends none).
 *
 * Performance: the block reads and writes its own leg of the wizard store, so the step does not subscribe
 * to the typed text. The textarea and the contact number are separate components; typing re-renders at
 * most the textarea, and the contact number not at all (see ContactPhoneField).
 */
function AddressFields({ testID, leg, withLocation = false, disabled = false, textError, showPhoneError = false }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const places = usePlacesSearch();
  const location = useDeviceLocation();
  const [resolving, setResolving] = useState(false);

  const useCurrent = async () => {
    const coords = await location.locate();
    if (!coords) {
      return;
    }
    patchLeg(leg, { lat: coords.latitude, lng: coords.longitude, placeId: null });
    setResolving(true);
    try {
      const line = await placesService.reverseGeocode(coords.latitude, coords.longitude);
      if (line) {
        patchLeg(leg, { text: line });
      }
    } catch {
      // Keep the coordinates; the user types the address.
    } finally {
      setResolving(false);
    }
  };

  return (
    <View testID={testID}>
      {withLocation && places.available && !disabled && (
        <View>
          <TextField
            testID={`${testID}-search`}
            variant="light"
            label={t.searchLocation}
            labelHidden
            value={places.input}
            onChangeText={places.setInput}
            placeholder={t.searchLocation}
            leftIcon={<Search width={22} height={22} color={colors.booking.muted} />}
            loading={places.loading}
            autoCorrect={false}
          />
          {places.suggestions.length > 0 && (
            <View testID={`${testID}-suggestions`} style={styles.suggestions}>
              {places.suggestions.map(s => (
                <Pressable
                  key={s.placeId}
                  testID={`${testID}-suggestion-${s.placeId}`}
                  onPress={async () => {
                    const d = await places.pick(s).catch(() => null);
                    patchLeg(leg, { text: d?.formatted || s.text, lat: d?.latitude ?? null, lng: d?.longitude ?? null, placeId: s.placeId });
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}
                >
                  <Pin width={18} height={18} color={colors.booking.fieldIcon} />
                  <AppText variant="body" color="booking.text" style={styles.suggestionText} numberOfLines={2}>
                    {s.text}
                  </AppText>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}
      {withLocation && !disabled && (
        <Pressable
          testID={`${testID}-current-location`}
          onPress={useCurrent}
          disabled={location.status === 'locating' || resolving}
          accessibilityRole="button"
          style={({ pressed }) => [styles.current, pressed && styles.pressed]}
        >
          {location.status === 'locating' || resolving ? (
            <ActivityIndicator size="small" color={colors.booking.link} />
          ) : (
            <Pin width={18} height={18} color={colors.booking.link} />
          )}
          <AppText variant="linkSmall" color="booking.link">
            {location.status === 'locating' ? t.locating : t.useCurrentLocation}
          </AppText>
        </Pressable>
      )}
      {withLocation && location.status === 'denied' && (
        <AppText testID={`${testID}-location-denied`} variant="hint" color="booking.subtitle">
          {t.locationDenied}
        </AppText>
      )}

      <AddressTextArea testID={testID} leg={leg} disabled={disabled} error={textError} />

      <ContactPhoneField testID={`${testID}-phone`} leg={leg} disabled={disabled} forceError={showPhoneError} />
    </View>
  );
}

export default memo(AddressFields);

/** The Address textarea: only this re-renders while the address is typed (the step doesn't). */
const AddressTextArea = memo(function AddressTextAreaInner({ testID, leg, disabled, error }: { testID: string; leg: AddressLeg; disabled: boolean; error?: string }) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const reveal = useRevealOnFocus();
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  const text = useBookingWizardStore(s => s[leg].text);
  return (
    <>
      <AppText variant="fieldLabel" color="booking.text" style={styles.label}>
        {t.addressLabel}
      </AppText>
      <View style={[styles.area, !!error && styles.areaError, disabled && styles.disabled]}>
        <TextInput
          ref={ref}
          testID={`${testID}-text`}
          value={text}
          onChangeText={next => patchLeg(leg, { text: next, placeId: null })}
          editable={!disabled}
          multiline
          placeholder={t.addressPlaceholder}
          placeholderTextColor={colors.booking.muted}
          accessibilityLabel={t.addressLabel}
          textAlignVertical="top"
          onFocus={() => reveal(ref.current)}
          style={[styles.areaInput, typography.variants.body, { color: colors.booking.text }]}
        />
      </View>
      {!!error && (
        <AppText testID={`${testID}-text-error`} variant="error" color="status.errorOnLight" style={styles.error}>
          {error}
        </AppText>
      )}
    </>
  );
});

/**
 * The Contact number (the step 4 typing-lag fix). The digits live in the native input (BufferedTextField:
 * uncontrolled, so a busy JS thread can't push stale text back and drop keystrokes) and in a ref. The
 * wizard store gets them on blur and when validity changes (shouldCommitPhone: once, at the 10th digit),
 * so a clean keystroke re-renders nothing and writes nothing global. Validated on blur or at 10 digits,
 * never per keystroke. A value set from outside (the user's own number pre-filled, a reset) is pushed in.
 */
const ContactPhoneField = memo(function ContactPhoneFieldInner({ testID, leg, disabled, forceError }: { testID: string; leg: AddressLeg; disabled: boolean; forceError: boolean }) {
  const styles = useThemedStyles(makeStyles);
  const stored = useBookingWizardStore(s => s[leg].phone);
  const field = useRef<BufferedTextFieldHandle>(null);
  /** What this field last wrote to (or read from) the store. */
  const committed = useRef(stored);
  /** BufferedTextField reads it once; kept fixed so a commit doesn't change the field's props. */
  const [initialValue] = useState(stored);
  const [left, setLeft] = useState(false);

  useEffect(() => {
    if (stored !== committed.current) {
      committed.current = stored;
      field.current?.setValue(stored);
    }
  }, [stored]);

  const commit = useCallback(
    (next: string) => {
      if (next !== committed.current) {
        committed.current = next;
        patchLeg(leg, { phone: next });
      }
    },
    [leg],
  );
  const onValueChange = useCallback(
    (next: string) => {
      if (shouldCommitPhone(committed.current, next)) {
        commit(next);
      }
    },
    [commit],
  );
  const onBlur = useCallback(() => {
    commit(field.current?.getValue() ?? committed.current);
    setLeft(true);
  }, [commit]);

  const showError = (left || forceError) && !isValidPhone(stored);
  return (
    <BufferedTextField
      ref={field}
      testID={testID}
      variant="light"
      label={t.phoneLabel}
      initialValue={initialValue}
      format={contactDigits}
      onValueChange={onValueChange}
      onBlur={onBlur}
      placeholder={t.phonePlaceholder}
      keyboardType="phone-pad"
      textContentType="telephoneNumber"
      autoComplete="tel"
      maxLength={10}
      disabled={disabled}
      error={showError ? t.phoneInvalid : undefined}
      style={styles.phone}
    />
  );
});

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    suggestions: { marginTop: 6, borderRadius: radius.field, borderWidth: 1, borderColor: colors.booking.fieldBorder, backgroundColor: colors.booking.card },
    suggestion: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
    suggestionText: { flex: 1 },
    current: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, alignSelf: 'flex-start' },
    pressed: { opacity: 0.8 },
    label: { marginTop: 12, marginBottom: 6 },
    area: {
      minHeight: 88,
      borderRadius: radius.field,
      borderWidth: 1,
      borderColor: colors.booking.fieldBorder,
      backgroundColor: colors.booking.field,
      padding: 10,
    },
    areaError: { borderColor: colors.status.error },
    areaInput: { minHeight: 64, padding: 0 },
    disabled: { opacity: 0.6 },
    error: { marginTop: 4 },
    phone: { marginTop: 16 },
  });
