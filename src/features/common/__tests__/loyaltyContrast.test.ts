import { colors } from '@/theme/colors';

/** WCAG 2 contrast of the loyalty / dealer text tokens on their tint (composited over the white card). */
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
  const parts = color.slice(color.indexOf('(') + 1, color.indexOf(')')).split(',').map(Number);
  const a = parts[3] ?? 1;
  return [0, 1, 2].map(i => Math.round(parts[i] * a + under[i] * (1 - a)));
}

const L = colors.loyalty;
const card = toRgb(L.card);
const PAIRS: [keyof typeof L, keyof typeof L][] = [
  ['joinedText', 'joinedBg'],
  ['invitedText', 'invitedBg'],
  ['countChipText', 'countChip'],
  ['avatarText', 'avatar'],
  ['chipAuthorisedText', 'chipAuthorised'],
  ['chipCertifiedText', 'chipCertified'],
  ['chipRatingText', 'chipRating'],
  ['chipOfferText', 'chipOffer'],
  ['earned', 'card'],
  ['spent', 'card'],
  ['accent', 'card'],
  ['heading', 'card'],
  ['open', 'card'],
  ['closed', 'card'],
];

describe('loyalty colour tokens', () => {
  it.each(PAIRS)('%s on %s is >= 4.5:1', (fg, bg) => {
    expect(ratio(toRgb(L[fg]), toRgb(L[bg], card))).toBeGreaterThanOrEqual(4.5);
  });
});
