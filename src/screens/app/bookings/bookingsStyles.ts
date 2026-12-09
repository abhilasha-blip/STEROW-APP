import { StyleSheet } from 'react-native';
import type { Theme } from '@/theme';

/**
 * My Bookings list + detail: every style in one place (no Figma yet; the designs will replace these values
 * without touching the screens). Built from the existing booking theme tokens.
 */
export const makeBookingsStyles = ({ colors, radius, spacing }: Theme) =>
  StyleSheet.create({
    listContent: { paddingBottom: spacing.xl, gap: 12 },
    card: { padding: 16, borderRadius: radius.md, backgroundColor: colors.booking.card, gap: 6 },
    cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    label: { width: 110 },
    value: { flex: 1 },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 24, paddingHorizontal: 10, borderRadius: radius.pill },
    badgeDot: { width: 6, height: 6, borderRadius: 3 },
    state: { marginTop: 40, alignItems: 'center', gap: 8 },
    center: { textAlign: 'center' },
    section: { marginTop: 16, padding: 16, borderRadius: radius.md, backgroundColor: colors.booking.card, gap: 8 },
    sectionTitle: { marginBottom: 4 },
    banner: {
      marginTop: 16,
      padding: 14,
      borderRadius: radius.md,
      backgroundColor: colors.booking.statusPendingBg,
      gap: 4,
    },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.booking.divider, marginVertical: 4 },
    timelineItem: { flexDirection: 'row', gap: 12 },
    timelineDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5, backgroundColor: colors.booking.link },
    timelineBody: { flex: 1, paddingBottom: 12 },
    actions: { marginTop: 16, gap: 8 },
    actionDisabled: { opacity: 0.5 },
    call: { alignSelf: 'flex-start' },
    loadMore: { alignSelf: 'center', marginTop: 8 },
    filters: { marginTop: 12, gap: 8 },
    countRow: { marginTop: 4, gap: 2 },
    subRow: { paddingLeft: 12 },
    lineGroup: { gap: 2 },
  });
