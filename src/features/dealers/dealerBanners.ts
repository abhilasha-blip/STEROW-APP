import type { ImageSourcePropType } from 'react-native';

export type DealerBanner = {
  id: string;
  headline: string;
  body: string;
  /** The lime link; shown only with an `action`. */
  linkLabel?: string;
  action?: 'bookService';
  image?: ImageSourcePropType;
};

/**
 * Service Dealers banner carousel. Empty: no banner. TODO(content): the Figma copy ("Keep your services on
 * track" / "View Today's Plan") is UNCONFIRMED and reads like the vendor app's; it lives only in the QA
 * fixtures until confirmed. TODO(licence): confirm the licence of design/new-screens dealers-banner-photo.
 */
export const DEALER_BANNERS: readonly DealerBanner[] = [];
