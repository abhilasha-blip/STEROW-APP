import { useWindowDimensions } from 'react-native';

/** 20pt sides, 16pt under 360pt (frames are 402pt wide; everything else is fluid). */
export const sidePadding = (width: number) => (width < 360 ? 16 : 20);
export const useSidePadding = () => sidePadding(useWindowDimensions().width);
/** Chips and small labels stop growing at this font scale (wrap rows take the rest). */
export const CHIP_FONT_SCALE = 1.2;
export const MIN_TOUCH = 44;
export const STAGGER_MS = 60;
/** Only the first rows of a list get a staggered entrance (later ones appear at once). */
export const MAX_STAGGERED_ROWS = 8;
