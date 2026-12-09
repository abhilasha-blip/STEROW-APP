import { BOOKING_STATUS_LABELS, CATEGORY_LABEL_FIXES, ESTIMATE_ITEM_STATUS_LABELS } from '@/constants/bookingEnums';

/** "ESSENTIAL SERVICES" → "Essential Services"; "picked_up" → "Picked Up". */
export function titleCase(raw: string): string {
  return raw
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/(^|\s)\S/g, c => c.toUpperCase());
}

/** Category names for display: title-cased, with the site's typo fixed ("INTERIROR" → "Interior"). */
export const categoryLabel = (raw: string | null) => (raw ? titleCase(CATEGORY_LABEL_FIXES[raw.trim().toUpperCase()] ?? raw) : '');

/** A DB status → its label; matched by lower/snake case; anything unknown is shown title-cased (never crashes). */
export function statusLabel(raw: string | null | undefined): string {
  if (!raw) {
    return '';
  }
  const key = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return (BOOKING_STATUS_LABELS as Readonly<Record<string, string>>)[key] ?? titleCase(raw);
}

export const statusKey = (raw: string | null | undefined) => (raw ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');

/** An estimate item's status (todo, in_progress, …) → its "Service progress" label; unknown → title-cased. */
export function estimateItemStatusLabel(raw: string | null | undefined): string {
  return raw ? ESTIMATE_ITEM_STATUS_LABELS[statusKey(raw)] ?? titleCase(raw) : '';
}
