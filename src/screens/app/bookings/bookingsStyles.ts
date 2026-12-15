import { StyleSheet } from 'react-native';
import type { Theme } from '@/theme';

/**
 * My Bookings list: every style in one place (no Figma yet; the designs will replace these values
 * without touching the screens). Built from the existing booking theme tokens.
 */
export const makeBookingsStyles = ({ colors, radius, spacing }: Theme) =>
  StyleSheet.create({
    listContent: { paddingBottom: spacing.xl, gap: 12 },
    card: { padding: 16, borderRadius: radius.md, backgroundColor: colors.booking.card, gap: 6 },
    cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    label: { width: 110 },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 24, paddingHorizontal: 10, borderRadius: radius.pill },
    badgeDot: { width: 6, height: 6, borderRadius: 3 },
    state: { marginTop: 40, alignItems: 'center', gap: 8 },
    center: { textAlign: 'center' },
    loadMore: { alignSelf: 'center', marginTop: 8 },
    countRow: { marginTop: 4, gap: 2 },
  });
