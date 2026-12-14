import { colors, resolveColor } from '@/theme/colors';
import { CHIP_COLORS, type ChipVariant } from '../parts';

/** WCAG 2 relative luminance / contrast (as statusBadgeContrast.test). */
const lin = (c: number) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const lum = ([r, g, b]: number[]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a: number[], b: number[]) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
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

const card = toRgb(colors.bookingDetail.card);
const c = (token: Parameters<typeof resolveColor>[1]) => resolveColor(colors, token);

describe('Booking Details chips and text', () => {
  it.each(Object.keys(CHIP_COLORS) as ChipVariant[])('%s chip: label >= 4.5:1 on its tint (over the white card)', variant => {
    const v = CHIP_COLORS[variant];
    expect(ratio(toRgb(c(v.text)), toRgb(c(v.bg), card))).toBeGreaterThanOrEqual(4.5);
  });

  it('body text, muted text, accent and the trash red on the white card', () => {
    expect(ratio(toRgb(colors.bookingDetail.text), card)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(toRgb(colors.bookingDetail.accent), card)).toBeGreaterThanOrEqual(4.5);
    // Icons / large text: 3:1 (WCAG 1.4.11).
    expect(ratio(toRgb(colors.bookingDetail.danger), card)).toBeGreaterThanOrEqual(3);
    expect(ratio(toRgb(colors.bookingDetail.muted), card)).toBeGreaterThanOrEqual(3);
  });

  it('text on the total band and the table header', () => {
    expect(ratio(toRgb(colors.bookingDetail.text), toRgb(colors.bookingDetail.band))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(toRgb(colors.bookingDetail.text), toRgb(colors.bookingDetail.tableHeader))).toBeGreaterThanOrEqual(4.5);
  });
});
