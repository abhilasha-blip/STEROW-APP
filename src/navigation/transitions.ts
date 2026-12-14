/**
 * Screen transitions for the signed-in shell. Tab switches and the screens the drawer opens (all in the
 * Home stack, plus My Bookings' own tab stack) change instantly: no slide, fade or other transition.
 * Change this one value to bring a transition back.
 */
export const SHELL_TRANSITION = 'none' as const;

/**
 * The bottom bar's accent pill: false = it jumps to the new tab (no slide on tab switches).
 * true = the old 350ms slide (still skipped under Reduce Motion).
 */
export const TAB_INDICATOR_SLIDES = false;
