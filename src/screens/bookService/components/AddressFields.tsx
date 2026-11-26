import React, { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Pin from '@/assets/icons/book-service/pin.svg';
import Search from '@/assets/icons/book-service/search.svg';
import AppText from '@/components/AppText';
import TextField from '@/components/TextField';
import { strings } from '@/constants/strings';
import { useDeviceLocation } from '@/hooks/booking/useDeviceLocation';
import { usePlacesSearch } from '@/hooks/booking/usePlacesSearch';
import { placesService } from '@/services/placesService';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { useRevealOnFocus } from './BookingLayout';

const t = strings.bookService.slot;

export type AddressValue = { text: string; phone: string; lat?: number | null; lng?: number | null; placeId?: string | null };

type Props = {
  testID: string;
  value: AddressValue;
  onChange: (patch: Partial<AddressValue>) => void;
  /** Places search + "Use my current location" (pickup); drop has the textarea and phone only. */
  withLocation?: boolean;
  disabled?: boolean;
  textError?: string;
  phoneError?: string;
};

/**
 * An address block (web step 4): "Search your location…" (Google Places; hidden without a key), "Use my
 * current location", the Address textarea (filled by a pick, always editable) and the Contact number.
 * Coordinates are kept in the wizard but not sent (the web sends none).
 */
export default function AddressFields({ testID, value, onChange, withLocation = false, disabled = false, textError, phoneError }: Props) {
  const { colors, typography } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const places = usePlacesSearch();
  const location = useDeviceLocation();
  const reveal = useRevealOnFocus();
  const areaRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [resolving, setResolving] = useState(false);

  const useCurrent = async () => {
    const coords = await location.locate();
    if (!coords) {
      return;
    }
    onChange({ lat: coords.latitude, lng: coords.longitude, placeId: null });
    setResolving(true);
    try {
      const line = await placesService.reverseGeocode(coords.latitude, coords.longitude);
      if (line) {
        onChange({ text: line });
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
                    onChange({ text: d?.formatted || s.text, lat: d?.latitude ?? null, lng: d?.longitude ?? null, placeId: s.placeId });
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

      <AppText variant="fieldLabel" color="booking.text" style={styles.label}>
        {t.addressLabel}
      </AppText>
      <View style={[styles.area, !!textError && styles.areaError, disabled && styles.disabled]}>
        <TextInput
          ref={areaRef}
          testID={`${testID}-text`}
          value={value.text}
          onChangeText={text => onChange({ text, placeId: null })}
          editable={!disabled}
          multiline
          placeholder={t.addressPlaceholder}
          placeholderTextColor={colors.booking.muted}
          accessibilityLabel={t.addressLabel}
          textAlignVertical="top"
          onFocus={() => reveal(areaRef.current)}
          style={[styles.areaInput, typography.variants.body, { color: colors.booking.text }]}
        />
      </View>
      {!!textError && (
        <AppText testID={`${testID}-text-error`} variant="error" color="status.errorOnLight" style={styles.error}>
          {textError}
        </AppText>
      )}

      <TextField
        testID={`${testID}-phone`}
        variant="light"
        label={t.phoneLabel}
        value={value.phone}
        onChangeText={phone => onChange({ phone: phone.replace(/\D/g, '').slice(0, 10) })}
        placeholder={t.phonePlaceholder}
        keyboardType="phone-pad"
        maxLength={10}
        disabled={disabled}
        error={phoneError}
        style={styles.phone}
      />
    </View>
  );
}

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
