/**
 * Raw colour palette.
 *
 * THIS IS THE ONLY FILE IN THE CODEBASE ALLOWED TO CONTAIN RAW COLOUR VALUES.
 * Components must never import from here directly – use semantic tokens from
 * `colors.ts` via `useTheme()` (or the `theme` export) instead.
 *
 * Values are measured from the Figma exports in /design (402 x 874 frames).
 */

function parseHex(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) {
    h = h
      .split('')
      .map(c => c + c)
      .join('');
  }
  if (h.length !== 6) {
    throw new Error(`expected #RGB or #RRGGBB, received "${hex}"`);
  }
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Linear mix of two colours: mix(a, b, 0.15) = 85% a + 15% b, returned as #RRGGBB. */
export function mix(a: string, b: string, t: number): string {
  const ca = parseHex(a);
  const cb = parseHex(b);
  return `#${ca
    .map((v, i) => Math.round(v + (cb[i] - v) * t))
    .map(v => v.toString(16).padStart(2, '0').toUpperCase())
    .join('')}`;
}

/**
 * Derive a translucent colour from a palette entry.
 * Accepts #RGB or #RRGGBB and returns an `rgba(r, g, b, a)` string.
 */
export function alpha(hex: string, opacity: number): string {
  const [r, g, b] = parseHex(hex);
  const a = Math.min(1, Math.max(0, opacity));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

const brandViolet = '#6C47FF';
const white = '#FFFFFF';
const black = '#000000';

export const palette = {
  // Background gradient (top-left highlight -> diagonal mid -> bottom).
  indigo700: '#352C92',
  indigo900: '#1D2061',
  indigo950: '#1B1F5E',
  /** Onboarding header base (design/onboarding step 2–4 frames: the frame fill under the glows). */
  indigo975: '#14163A',

  // Brand violet: primary buttons, links, focus. Change this one value to re-brand.
  violet500: brandViolet,
  /** Button gradient end. Figma #8262FF = violet500 mixed 15% with white. */
  violet400: mix(brandViolet, white, 0.15),
  /** Background glows (kept separate so the backdrop doesn't change with the brand colour). */
  violetGlow: '#6C47FF',

  // Accents & neutrals.
  lime400: '#C8F135',
  /** Onboarding light content sheet (design/onboarding). */
  mist50: '#F4F4F8',
  mist100: '#E8E8F0',
  /** Round close / remove buttons on the light sheet. */
  mist200: '#DFDFE7',
  /**
   * Disabled primary button (design/onboarding step 2–4): Figma draws slate400 at 40% over mist50,
   * which flattens to #D0D0DB. Kept solid so the button looks the same on any surface.
   */
  mist300: mix('#9B9BB0', '#F4F4F8', 0.6),
  slate400: '#9B9BB0',
  navy600: '#2F4A75',
  navy500: '#344C72',
  /** Dark text on light surfaces (onboarding labels and input text). */
  ink900: '#0D0F2B',

  // Dashboard / drawer / My Documents / Share Access (design/dashboard, 2026-11-23).
  /** Tile icon circles. */
  mist150: '#E1E1EA',
  /** Tab bar top border. */
  mist175: '#E1E1E5',
  /** "Active" status pill border (My Documents). */
  grey300: '#D4D4D4',
  /** Section titles ("Quick Links", "Document List", "Personal Information") and card names. */
  brown900: '#4A2511',
  /** SOS button. */
  orange400: '#FF8D28',
  /** "1 Pending" (Challans), unverified email. */
  red500: '#FF474A',
  /** Verified badges, health check. */
  green500: '#34C759',
  /** My Bookings status chip TEXT on their 14% / 10% tints (>= 4.5:1, WCAG AA; the bright shades fail). */
  orange800: '#A34B07',
  green800: '#127235',
  red700: '#C62828',

  // Refer a Friend, My Rewards, Service Dealers, Dealers Details (design/new-screens, 2026-12-09).
  /** Accent text on a violet tint (avatar initials, "Authorised"): >= 4.5:1 where violet500 isn't. */
  violet600: mix(brandViolet, black, 0.2),
  /** Rating stars. */
  yellow400: '#FFCC00',
  /** My Rewards summary card: light lavender gradient (start → end). */
  lavender100: '#EFEAFF',
  lavender200: '#DCD1FF',

  // Book a Service (design/book-service, 2026-11-24).
  /** Screen / card subtitles ("Select the vehicle you want to service"), upcoming step labels. */
  grey500: '#8F9098',
  /** Vehicle numbers, service-row subtitles, centre addresses. */
  grey550: '#868686',

  // Dashboard "P · Spotlight v2" (2026-11-30).
  /** Hero gradient start; also the dark text colour on the light page. */
  night950: '#14122B',
  night900: '#1B1747',
  night800: '#2B1F6E',
  /** Hero glows. */
  glowViolet: '#5B3FD9',
  glowBlue: '#2E6BFF',
  /** Page background and its glows. */
  lilac50: '#F4F2FF',
  glowSky: '#9FD0FF',
  glowLime: '#D6F26B',
  /** Email under "Welcome". */
  lilac300: '#B9B5F5',
  /** Secondary text on the light page. */
  dusk600: '#4B4872',
  /** Accent tint (Book Service bubble, accent-soft). */
  violet100: '#ECE8FF',
  lime350: '#C8F031',
  orange350: '#FF9A2E',
  red650: '#D8392E',
  red450: '#FF5A4F',
  amber100: '#FFE9CC',
  amber700: '#B45F00',
  /** Tile icon bubbles: tint / icon. */
  periwinkle100: '#E6ECFF',
  periwinkle700: '#3B4BD6',
  indigo100: '#E3E6FF',
  indigo800: '#2A2F8F',
  purple100: '#F1E8FF',
  purple600: '#8A4DEB',
  sky100: '#E1F0FF',
  blue700: '#1F5FC7',
  rose100: '#FFE3E0',

  // Dashboard promo carousel (2026-11-30).
  blue600: '#2F5BE0',
  navy700: '#1B2A8F',
  violet700: '#3B1FC4',
  indigo600: '#33399C',
  /** Promo labels ("ADVANCED SERVICE"). */
  periwinkle200: '#C9D4FF',
  /** Promo progress-bar track. */
  lavender150: '#E6E3F7',

  // Booking Details (docs/design/booking-details, 2026-12-14).
  /** Grey chip text ("Pending") on its mist tint: >= 4.5:1 where grey550 isn't. */
  grey650: '#5F6068',
  /** Static map preview: land, water, parks and the highway line (a placeholder until a maps SDK). */
  mapLand: '#EEF0F4',
  mapWater: '#C7E1F7',
  mapPark: '#DCEFD8',
  mapHighway: '#F2D25C',
  /** Unpaid invoice chip tint (Booking Details, design 11). */
  rose50: '#FFF3F2',

  white,
  black,
  red400: '#FF6B6B',
  /**
   * Error text on light surfaces: red400 darkened 30% so it reaches WCAG AA (4.8:1 on mist50).
   * Not in Figma – red400 alone is only 2.5:1 there.
   */
  red600: mix('#FF6B6B', black, 0.3),
} as const;

export type PaletteColor = (typeof palette)[keyof typeof palette];
