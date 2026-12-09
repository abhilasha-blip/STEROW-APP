import { colors } from '@/theme/colors';
import { BADGE_TONES, badgeColors } from '../components/BookingStatusBadge';

/** WCAG 2 relative luminance / contrast. */
const lin = (c: number) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const lum = ([r, g, b]: number[]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a: number[], b: number[]) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** A 6-digit hex or an rgba colour string, composited over `under`. */
function toRgb(color: string, under: number[] = [255, 255, 255]): number[] {
  const hex = color.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    return [0, 2, 4].map(i => parseInt(hex[1].slice(i, i + 2), 16));
  }
  const m = color.match(/^rgba?\(([^)]+)\)$/);
  if (!m) {
    throw new Error(`unparsed colour ${color}`);
  }
  const [r, g, b, a = 1] = m[1].split(',').map(Number);
  return [r, g, b].map((c, i) => c * a + under[i] * (1 - a));
}

describe('My Bookings status chips', () => {
  it.each(BADGE_TONES)('%s: label text >= 4.5:1 on its tint (over the white card)', tone => {
    const c = badgeColors(tone);
    const card = toRgb(colors.booking.card);
    expect(ratio(toRgb(colors.booking[c.text]), toRgb(colors.booking[c.bg], card))).toBeGreaterThanOrEqual(4.5);
  });
});
