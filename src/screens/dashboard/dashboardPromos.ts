/**
 * Dashboard promo carousel slides (shown last on the dashboard, after Quick Links). Copy lives here so it
 * can be replaced without touching the component. Never invent prices or offers: only the Advanced
 * Service headline is final copy.
 */

/** Where a slide goes: the same places as the existing entries (see DashboardScreen). */
export type PromoAction =
  /** The Book Service tile's entry (no params: the route has no preselection). */
  | 'bookService'
  /** The drawer's "Refer a Friend" row (Coming Soon until a referral screen exists). */
  | 'refer';

export type PromoIcon = 'calendarCheck' | 'gift';

/** Gradient token pair in `colors.spotlight` (start → end). */
export type PromoGradient = 'promoAdvanced' | 'promoRefer' | 'promoBasic';

export type DashboardPromo = {
  id: string;
  /** Small caps label (rendered uppercase). */
  label: string;
  headline: string;
  icon: PromoIcon;
  gradient: PromoGradient;
  action: PromoAction;
};

export const DASHBOARD_PROMOS: readonly DashboardPromo[] = [
  {
    id: 'advanced-service',
    label: 'Advanced Service',
    headline: '8 checks at ₹2,799, down from ₹3,192',
    icon: 'calendarCheck',
    gradient: 'promoAdvanced',
    action: 'bookService',
  },
  {
    id: 'refer-earn',
    label: 'Refer & Earn',
    // TODO: confirm copy (placeholder).
    headline: 'Invite friends and earn rewards',
    icon: 'gift',
    gradient: 'promoRefer',
    action: 'refer',
  },
  {
    id: 'basic-service',
    label: 'Basic Service',
    // TODO: confirm copy and price (placeholder: no price until confirmed).
    headline: 'Essential checks for your car',
    icon: 'calendarCheck',
    gradient: 'promoBasic',
    action: 'bookService',
  },
];

/**
 * The slides the user can act on today: service slides only where the Book Service tile shows (booking
 * permission and not the no-vehicle state); Refer & Earn follows the drawer's "Refer a Friend" row,
 * which is always available.
 */
export function visiblePromos(
  promos: readonly DashboardPromo[],
  { canBookService }: { canBookService: boolean },
): DashboardPromo[] {
  return promos.filter(p => (p.action === 'bookService' ? canBookService : true));
}
