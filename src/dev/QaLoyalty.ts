/**
 * DEV ONLY: fixtures for Refer a Friend, My Rewards, Service Dealers and Dealers Details. They follow the
 * Figma frames (design/new-screens) and stress cases (long names, a 40-character code, 99,999+ points).
 * Used by the `-qaScenario refer-*` / `rewards-*` / `dealers-*` launches (QaDashboard, under __DEV__)
 * and by component tests. Never imported by app code.
 */
import bannerPhoto from '@/assets/images/loyalty/dealers-banner-photo.webp';
import { queryClient } from '@/api/queryClient';
import type { DealerBanner } from '@/features/dealers/dealerBanners';
import type { DealerExtrasMap } from '@/features/dealers/useDealers';
import type { DealerDetailData } from '@/features/dealers/useDealerDetail';
import { queryKeys } from '@/hooks/api/queryKeys';
import type { BookingCentre } from '@/services/bookingTypes';
import type { BranchSchedule } from '@/utils/booking/slots';
import { loyaltyKeys } from '@/features/common/queryKeys';
import { EMPTY_REFERRAL, type ReferralData } from '@/features/referral/useReferral';
import { EMPTY_REWARDS, type RewardsData } from '@/features/rewards/useRewards';

const fresh = { staleTime: Infinity, gcTime: Infinity };
const set = <T,>(key: readonly unknown[], data: T) => {
  queryClient.setQueryDefaults(key, fresh);
  queryClient.setQueryData(key, data);
};

/* ------------------------------------------- Refer a Friend ------------------------------------------- */

export const QA_REFERRAL: ReferralData = {
  code: 'STR6TTAWW',
  rewardPoints: 100,
  referrals: [
    { id: 'r1', name: 'Sumanth', phone: '917075440018', status: 'joined' },
    { id: 'r2', name: 'Charan', phone: '9876543210', status: 'invited' },
  ],
};

export const QA_REFERRAL_LONG: ReferralData = {
  code: 'STR6TTAWW-ABCDEFGHIJ-KLMNOPQRST-UVWXYZ0123',
  rewardPoints: 99999,
  referrals: Array.from({ length: 30 }, (_, i) => ({
    id: `rl${i}`,
    name: i === 0 ? 'Venkata Sai Krishna Chaitanya Subrahmanyam Reddy' : `Friend ${i + 1}`,
    phone: `98765${String(43210 + i).padStart(5, '0')}`,
    status: i % 3 === 0 ? ('joined' as const) : ('invited' as const),
  })),
};

export function seedReferral(uid: string, data: ReferralData = QA_REFERRAL) {
  set(loyaltyKeys.referral(uid), data);
}

export const QA_REFERRAL_EMPTY = EMPTY_REFERRAL;

/* --------------------------------------------- My Rewards --------------------------------------------- */

export const QA_REWARDS: RewardsData = {
  totalPoints: 1350,
  earned: 1530,
  redeemed: 180,
  history: [
    { id: 'h1', date: '2026-11-24', title: 'Periodic service completed', amount: 180 },
    { id: 'h2', date: '2026-11-20', title: 'Service centre review', amount: 50 },
    { id: 'h3', date: '2026-11-18', title: 'Referral reward', amount: 250 },
    { id: 'h4', date: '2026-11-14', title: 'Booking reward', amount: 120 },
    { id: 'h5', date: '2026-11-10', title: 'Reward redeemed', amount: -180 },
  ],
};

export const QA_REWARDS_LONG: RewardsData = {
  totalPoints: 1234567,
  earned: 1299999,
  redeemed: 65432,
  history: Array.from({ length: 30 }, (_, i) => ({
    id: `hl${i}`,
    date: `2026-11-${String(30 - (i % 28)).padStart(2, '0')}`,
    title: i === 0 ? 'Periodic service completed at MG Service Center Gachibowli, Hyderabad' : `Booking reward ${i + 1}`,
    amount: i % 4 === 3 ? -99999 : 123456,
  })),
};

export const QA_REWARDS_EMPTY = EMPTY_REWARDS;

export function seedRewards(uid: string, data: RewardsData = QA_REWARDS) {
  set(loyaltyKeys.rewards(uid), data);
}

/* ------------------------------------------ Service Dealers ------------------------------------------ */

const dealer = (id: string, vendor: string, branch: string, address: string, multi: boolean, lat: number, lng: number): BookingCentre => ({
  branchId: id,
  vendorId: `vendor-${id}`,
  vendorName: vendor,
  branchName: branch,
  brandNames: [],
  multibrand: multi,
  address,
  city: 'Hyderabad',
  state: 'Telangana',
  pinCode: '500032',
  mainBranch: false,
  latitude: lat,
  longitude: lng,
  phone: '9876543210',
});

/** The frame's five dealers (names / numbers are Figma placeholders), then filler rows for infinite scroll. */
export const QA_DEALERS: BookingCentre[] = [
  dealer('d1', 'MG Service Center', 'Gachibowli', 'Survey No. 112, Gachibowli', false, 17.4401, 78.3489),
  dealer('d2', 'Bosch Car Center', 'Kondapur', 'Kothaguda road, Kondapur', false, 17.4699, 78.3578),
  dealer('d3', 'Goodyear Autocar', 'Madhapur', 'Madhapur Main Road', true, 17.4483, 78.3915),
  dealer('d4', 'Mahindra Service Center', 'Hitec City', 'Hitec City', false, 17.4504, 78.3808),
  dealer('d5', 'MRF Tyres & Service', 'Miyapur', 'Miyapur', true, 17.4969, 78.3548),
  ...Array.from({ length: 40 }, (_, i) =>
    dealer(`f${i}`, `Service Point ${i + 1}`, `Area ${i + 1}`, `Plot ${i + 10}, Road No. ${i + 2}`, i % 2 === 0, 17.4 + i * 0.003, 78.35 + i * 0.002),
  ),
];

export const QA_DEALER_EXTRAS: DealerExtrasMap = {
  d1: { authorised: true, rating: { average: 4.6, count: 320 }, offer: '10% off on General Service', sinceYear: 2018 },
  d2: { certified: true, rating: { average: 4.4, count: 280 }, offer: 'Free car health check (Worth ₹499)' },
  d3: { rating: { average: 4.3, count: 190 }, offer: '15% Off on tyre & wheel care' },
  d4: { authorised: true, rating: { average: 4.5, count: 410 }, offer: 'Upto 20% Off on AMC packages' },
  d5: { certified: true, rating: { average: 4.2, count: 160 }, offer: 'Upto 20% Off on AMC packages' },
};

/** Stress: a long name and address, all six chips, a long offer. */
export const QA_DEALERS_LONG: BookingCentre[] = [
  dealer('l1', 'Sri Venkateswara Multi Brand Car Care and Service Centre Private Limited', 'Kukatpally Housing Board Colony Phase 3', 'Plot No. 1234, Survey No. 56/7A, Near Metro Pillar 789, Opposite Big Bazaar', true, 17.49, 78.39),
  ...QA_DEALERS.slice(0, 4),
];
export const QA_DEALER_EXTRAS_LONG: DealerExtrasMap = {
  ...QA_DEALER_EXTRAS,
  l1: { authorised: true, certified: true, rating: { average: 4.95, count: 123456 }, offer: 'Free car health check worth ₹1,499 with every periodic service booked this month', sinceYear: 1999 },
};

/** UNCONFIRMED Figma copy (TODO(content)); QA only, never in DEALER_BANNERS until confirmed. */
export const QA_DEALER_BANNERS: DealerBanner[] = [1, 2, 3].map(n => ({
  id: `b${n}`,
  headline: 'Keep your services on track',
  body: 'Quickly manage leads, services and deliveries - all in one place.',
  linkLabel: 'View Today’s Plan',
  image: bannerPhoto,
}));

const QA_DEALER_SCHEDULE: BranchSchedule = {
  hours: [1, 2, 3, 4, 5, 6].map(d => ({ dayOfWeek: d, from: '09:00', to: '19:00' })),
  holidays: [],
};

export function seedDealers(opts: { centres?: BookingCentre[]; extras?: DealerExtrasMap; banners?: DealerBanner[] } = {}) {
  const centres = opts.centres ?? QA_DEALERS;
  set(queryKeys.bookingCentres(), centres);
  set(loyaltyKeys.dealerExtras(), opts.extras ?? QA_DEALER_EXTRAS);
  set(loyaltyKeys.dealerBanners(), opts.banners ?? QA_DEALER_BANNERS);
  centres.forEach(c => set(queryKeys.branchSchedule(c.branchId), QA_DEALER_SCHEDULE));
}

/* ------------------------------------------ Dealers Details ------------------------------------------ */

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

/** The frame's sections for d1 (placeholders). The rating average / count comes from QA_DEALER_EXTRAS. */
export const QA_DEALER_DETAIL: DealerDetailData = {
  services: [
    { id: 's1', label: 'Periodic service', icon: 'periodic' },
    { id: 's2', label: 'Repair & Maintenance', icon: 'repair' },
    { id: 's3', label: 'Tyres & Wheel Care', icon: 'tyres' },
    { id: 's4', label: 'Battery Service', icon: 'battery' },
    { id: 's5', label: 'AC Service & Repair', icon: 'ac' },
    { id: 's6', label: 'Diagnostics & Health Check', icon: 'diagnostics' },
    { id: 's7', label: 'Wheel Alignment & Balancing', icon: 'tyres' },
  ],
  offers: [
    { id: 'o1', title: '10% off', subtitle: 'on General Service' },
    { id: 'o2', title: 'Free car health check', subtitle: 'Worth ₹499' },
    { id: 'o3', title: '15% off', subtitle: 'on tyre & wheel care' },
  ],
  gallery: { photos: [1, 2, 3, 4].map(n => ({ id: `g${n}`, image: bannerPhoto })), total: 12 },
  distribution: [72, 18, 6, 3, 1],
  reviews: [
    { id: 'rv1', name: 'Rajesh Kumar', at: daysAgo(14), rating: 5, text: 'Excellent service and professional staff, Quick turnaround and transparent billing. Highly recommended!' },
    { id: 'rv2', name: 'Priya Sharma', at: daysAgo(30), rating: 4, text: 'Good work on the AC service.' },
  ],
};

export function seedDealerDetail(branchId: string, data: DealerDetailData = QA_DEALER_DETAIL) {
  set(loyaltyKeys.dealerDetail(branchId), data);
}
