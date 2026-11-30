import type { TextStyle } from 'react-native';

/**
 * Typography tokens (Plus Jakarta Sans). No colours here – components combine a
 * variant with a colour token.
 *
 * Font files live in src/assets/fonts and are named after their PostScript
 * names, so the same `fontFamily` string works on iOS and Android.
 * NEVER combine `fontWeight` with a custom fontFamily – pick the weight via
 * the family instead (it breaks on Android otherwise).
 *
 * Sizes were recovered from the Figma frames by fitting each string's ink
 * width against the font's glyph metrics.
 */
export const fontFamily = {
  regular: 'PlusJakartaSans-Regular',
  medium: 'PlusJakartaSans-Medium',
  semiBold: 'PlusJakartaSans-SemiBold',
  bold: 'PlusJakartaSans-Bold',
} as const;

/**
 * Minimum lineHeight / fontSize for text inputs and the OTP digits. Plus Jakarta Sans declares
 * ascent + descent = 1.26 em (hhea 1038 / -222 per 1000) but its deepest descenders reach 0.356 em
 * (OS/2 winDescent), so a line box sized from the font (no lineHeight, includeFontPadding off) cuts the
 * tails of g, y, p, q, j.
 */
export const INPUT_LINE_HEIGHT_RATIO = 1.35;
/** The font's own line height (hhea ascent + descent) / fontSize. */
export const FONT_NATURAL_LINE_RATIO = 1.26;

/**
 * iOS draws a single-line TextInput's extra leading (lineHeight − natural line) above the text, which
 * moves it down by that much. A bottom padding of twice that re-centres it in the field.
 */
export function iosInputCentering(variant: { fontSize?: number; lineHeight?: number }): number {
  const { fontSize, lineHeight } = variant;
  if (!fontSize || !lineHeight) {
    return 0;
  }
  return Math.max(0, Math.round(2 * (lineHeight - FONT_NATURAL_LINE_RATIO * fontSize) * 10) / 10);
}

type Variant = Pick<TextStyle, 'fontFamily' | 'fontSize' | 'lineHeight' | 'letterSpacing'>;

const v = (
  family: string,
  fontSize: number,
  lineHeight?: number,
  letterSpacing?: number,
): Variant => ({
  fontFamily: family,
  fontSize,
  ...(lineHeight !== undefined && { lineHeight }),
  ...(letterSpacing !== undefined && { letterSpacing }),
});

export const variants = {
  /** "Sign In", "Create Account", "Verify OTP" */
  screenTitle: v(fontFamily.semiBold, 24, 32),
  /** Sign In subtitle */
  subtitle: v(fontFamily.regular, 14, 20),
  /** Create Account subtitle, OTP description */
  bodyLarge: v(fontFamily.regular, 16, 19),
  /** "PIN", "Mobile Number", "Code" */
  label: v(fontFamily.regular, 16, 20),
  /**
   * Text field text + placeholder. Inputs need an explicit lineHeight ≥ 1.35 × fontSize: without one the
   * line box comes from the font's ascent/descent (with includeFontPadding off on Android) and the
   * descenders of g, y, p, q, j can be cut at the bottom. See INPUT_LINE_HEIGHT_RATIO.
   */
  input: v(fontFamily.regular, 16, 22),
  /** Mobile field text, placeholder and "+91" prefix */
  inputLarge: v(fontFamily.regular, 18, 25),
  /** Primary button label */
  button: v(fontFamily.medium, 18, 24),
  /** "Or Log in with", "Don't have an account?" */
  small: v(fontFamily.regular, 15, 20, 0.2),
  /** "Sign up" link */
  smallStrong: v(fontFamily.medium, 15, 20),
  /** "Resend code in" */
  caption: v(fontFamily.regular, 14, 20, 0.15),
  /** Countdown "00:12" / "Resend code" */
  captionStrong: v(fontFamily.medium, 15, 20),
  /** Biometric button labels */
  biometric: v(fontFamily.medium, 16, 20),
  /** OTP box digit */
  otpDigit: v(fontFamily.semiBold, 22, 30),
  /** Inline field errors */
  error: v(fontFamily.regular, 13, 18),

  // Onboarding (design/onboarding – sizes and weights fitted from the outlined glyphs).
  /** Current step "1" in "1/4" */
  stepCurrent: v(fontFamily.bold, 16, 20),
  /** "/4" */
  stepTotal: v(fontFamily.regular, 14, 20),
  /** Light field labels: "DL Number", "Full Name", "Upload your DL"; also "Or" */
  fieldLabel: v(fontFamily.regular, 14, 18),
  /** Light field text + placeholder (lineHeight ≥ 1.35 × fontSize, see `input`) */
  inputSmall: v(fontFamily.regular, 14, 19),
  /** "Profile image" */
  avatarLabel: v(fontFamily.medium, 16, 20),
  /** "Edit Profile Image" */
  sheetTitle: v(fontFamily.semiBold, 16, 20),
  /** "Next", "Select" (onboarding buttons are SemiBold; auth buttons stay Medium) */
  buttonStrong: v(fontFamily.semiBold, 18, 24),
  /** "Skip for now", "Cancel" */
  link: v(fontFamily.bold, 14, 20),
  /** "Browse File" */
  linkSmall: v(fontFamily.semiBold, 14, 20),
  /** "Upload DL image" */
  body: v(fontFamily.regular, 14, 20),
  /** "JPEG, PNG … Upto 10 MB" */
  hint: v(fontFamily.regular, 12, 16),
  /** Unselected chip ("Petrol"). */
  chip: v(fontFamily.regular, 14, 18),
  /** Selected chip ("Electric ✓"). */
  chipSelected: v(fontFamily.semiBold, 14, 18),

  // design/dashboard (sizes fitted from the glyph outlines' heights in the SVG exports).
  /** "Welcome John!" */
  welcome: v(fontFamily.medium, 26, 32, -1),
  /** The email under it, drawer email. */
  welcomeEmail: v(fontFamily.regular, 15, 20, -0.55),
  /** Vehicle card name ("MG ZS EV"), tile titles, document names. */
  cardTitle: v(fontFamily.semiBold, 16, 20),
  /** Vehicle number, row subtitles. */
  cardSubtitle: v(fontFamily.regular, 14, 18),
  /** "2 Available", "1 Pending". */
  count: v(fontFamily.medium, 14, 18),
  /** "Quick Links", "Document List", "Personal Information". */
  sectionTitle: v(fontFamily.semiBold, 20, 26),
  /** Smaller section titles on the light screens ("Personal Information"). */
  sectionTitleSmall: v(fontFamily.semiBold, 16, 20),
  /** Quick link labels, pill text. */
  tiny: v(fontFamily.regular, 12, 15),
  tinyStrong: v(fontFamily.medium, 12, 15),
  /** Bottom tab labels. */
  tab: v(fontFamily.regular, 12, 16),
  tabActive: v(fontFamily.semiBold, 12, 16),
  /** "Check your vehicle health". */
  bannerTitle: v(fontFamily.semiBold, 22, 26),
  /** "80%" in the health ring. */
  ringValue: v(fontFamily.bold, 24, 28),
  /** Drawer name. */
  drawerName: v(fontFamily.semiBold, 22, 28),
  /** Drawer rows. */
  drawerRow: v(fontFamily.regular, 16, 20),
  /** Back-arrow headers ("My Documents"). */
  headerTitle: v(fontFamily.semiBold, 20, 26),
  /** Document cards on onboarding 3/3 ("Registration Certificate (RC)"). */
  documentTitle: v(fontFamily.semiBold, 17, 22),
  /** "Upload File" / "Add Manually". */
  tileAction: v(fontFamily.semiBold, 15, 20),

  // design/book-service (sizes fitted from the outlined glyph heights, 402pt frames).
  /** Stepper numbers inside the 32pt circles. */
  stepNumber: v(fontFamily.semiBold, 14, 18),
  /** Stepper labels: done / current (SemiBold) and upcoming (Regular). */
  stepLabel: v(fontFamily.semiBold, 12, 16),
  stepLabelMuted: v(fontFamily.regular, 12, 16),
  /** "Choose Vehicle", "Custom Services", "Date & Time". */
  bookingTitle: v(fontFamily.semiBold, 17, 22),
  /** Service rows ("Headlight Issue"), centre names, option-card titles. */
  rowTitle: v(fontFamily.semiBold, 15, 20),
  /** Centre names (step3.svg: "MG Service Center-Gachibowli" fits one line beside the radio). */
  centreName: v(fontFamily.semiBold, 14, 18),
  /** Vehicle numbers, row / option-card subtitles. */
  rowSubtitle: v(fontFamily.regular, 13, 17),
  /** Centre addresses, example prompts, the 0/500 counter. */
  meta: v(fontFamily.regular, 12, 16),
  /** Centre badges ("Authorised", "4.6 (320)"). */
  badge: v(fontFamily.medium, 11, 14),
  /** Congratulations title. */
  successTitle: v(fontFamily.semiBold, 24, 30),

  // Dashboard "P · Spotlight v2" (Sora in the design; the app font stands in).
  /** "Welcome John!" in the hero. */
  heroWelcome: v(fontFamily.bold, 28, 34, -0.5),
  /** "Your profile is pending". */
  spotTitle: v(fontFamily.bold, 12, 16),
  /** Tile names, quick link labels, tab labels' base. */
  spotName: v(fontFamily.semiBold, 14, 18),
  /** Tile counts, pill text, "83% complete". */
  spotCount: v(fontFamily.semiBold, 11, 14),
  /** "Complete", "Check Now", "View all". */
  spotButton: v(fontFamily.semiBold, 13, 16),
  /** Health banner title. */
  spotBannerTitle: v(fontFamily.bold, 18, 23),
  /** Health banner body. */
  spotBody: v(fontFamily.regular, 12, 16),
  /** "Quick Links". */
  spotSection: v(fontFamily.bold, 18, 22),
  /** Promo card label ("ADVANCED SERVICE") and headline. */
  promoLabel: v(fontFamily.semiBold, 12, 16, 0.5),
  promoHeadline: v(fontFamily.bold, 20, 26),
  /** Quick link labels. */
  spotLink: v(fontFamily.semiBold, 12, 15),
  /** Floating tab bar labels. */
  spotTab: v(fontFamily.semiBold, 10, 13),
} as const;

export type TypographyVariant = keyof typeof variants;

export const typography = { fontFamily, variants } as const;
export type Typography = typeof typography;
