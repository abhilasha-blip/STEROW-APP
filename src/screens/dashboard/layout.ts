/** Dashboard "P · Spotlight v2" layout: everything derives from the window width (never fixed widths). */

/** Gap between tiles, columns and blocks. */
export const GAP = 12;
/** The profile bar overlaps the hero's bottom edge by this much. */
export const PROFILE_OVERLAP = 20;
/** Hero row height (welcome text column and the car block). */
export const HERO_ROW = 112;
export const HEADER_ROW = 44;
/** Card heights (minimums: they grow with the font scale instead of clipping). */
export const TILE_HEIGHT = 96;
export const PROFILE_BAR_HEIGHT = 56;
/** Hero text, tiles and the banner cap the OS font scale here (the layout grows up to it). */
export const MAX_FONT_SCALE = 1.2;

/** 20pt sides, 16pt on narrow phones (< 360pt). */
export const sidePadding = (width: number) => (width < 360 ? 16 : 20);

/** Two tile columns: (screen − 2 × side − gap) / 2. */
export const tileWidth = (width: number) => Math.floor((width - 2 * sidePadding(width) - GAP) / 2);

/** The hero car block: min(140, 36% of the screen width), as tall as the hero row. */
export const carBlockWidth = (width: number) => Math.min(140, Math.round(width * 0.36));
