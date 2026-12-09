import { Linking, Share } from 'react-native';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { strings } from '@/constants/strings';
import { QA_DEALER_DETAIL, seedDealerDetail, seedDealers } from '@/dev/QaLoyalty';
import { loyaltyKeys } from '@/features/common/queryKeys';
import { queryKeys } from '@/hooks/api/queryKeys';
import { slotService } from '@/services/slotService';
import DealerDetailsScreen from '../DealerDetailsScreen';
import { dealerFavouritesSource } from '../useDealerDetail';
import { TEST_UID, renderScreen, resetSeeds, signInTestUser } from '../../../../test/renderScreen';

const t = strings.dealers;
const KEYS = [
  queryKeys.bookingCentres(),
  loyaltyKeys.dealerExtras(),
  loyaltyKeys.dealerBanners(),
  loyaltyKeys.dealerDetail('d1'),
  loyaltyKeys.dealerDetail('d3'),
  loyaltyKeys.dealerFavourites(TEST_UID),
  queryKeys.branchSchedule('d1'),
  queryKeys.branchSchedule('d3'),
];
const FROM = { latitude: 17.4486, longitude: 78.3908 };

beforeEach(signInTestUser);
afterEach(() => {
  resetSeeds(KEYS);
  jest.restoreAllMocks();
});

describe('Dealers Details', () => {
  it('centre only (no extras / details): hero, location + hours, Book Now; every other section hidden', async () => {
    seedDealers({ extras: {}, banners: [] });
    await renderScreen(DealerDetailsScreen, { branchId: 'd3' });
    expect(await screen.findByTestId('dealer-name')).toHaveTextContent('Goodyear Autocar - Madhapur');
    expect(screen.queryByTestId('dealer-hero-authorised')).toBeNull();
    expect(screen.queryByTestId('dealer-hero-rating')).toBeNull();
    expect(screen.queryByTestId('dealer-since')).toBeNull();
    expect(screen.getByTestId('dealer-address')).toHaveTextContent('Madhapur Main Road, Hyderabad, 500032');
    expect(screen.getByTestId('dealer-open-status')).toHaveTextContent(new RegExp(`${t.openNow}|${t.closed}`));
    expect(screen.queryByTestId('dealer-distance')).toBeNull(); // no location passed
    for (const id of ['dealer-services', 'dealer-offers', 'dealer-gallery', 'dealer-reviews', 'dealer-favourite']) {
      expect(screen.queryByTestId(id)).toBeNull();
    }
    expect(screen.queryByText(t.services)).toBeNull();
    expect(screen.getByTestId('dealer-share')).toBeTruthy();
    expect(screen.getByTestId('dealer-book')).toBeTruthy();
  });

  it('full fixture: chips, rating and Since; Reviews uses the SAME count as the hero; distance from the list location', async () => {
    seedDealers();
    seedDealerDetail('d1');
    await renderScreen(DealerDetailsScreen, { branchId: 'd1', from: FROM });
    expect(await screen.findByTestId('dealer-hero-authorised')).toBeTruthy();
    expect(screen.getByTestId('dealer-hero-rating')).toHaveTextContent(`4.6 (${t.reviews('320')})`);
    expect(screen.getByTestId('dealer-reviews-count')).toHaveTextContent(t.reviews('320'));
    expect(screen.getByTestId('dealer-reviews-average')).toHaveTextContent(/4\.6\/5/);
    expect(screen.getByTestId('dealer-since')).toHaveTextContent(t.since(2018));
    expect(screen.getByTestId('dealer-distance')).toHaveTextContent(/km/);
    expect(screen.getByTestId('rating-bar-5').props.accessibilityLabel).toBe(t.barA11y(5, 72));
    expect(screen.getByTestId('rating-bar-1')).toHaveTextContent(/1%/);
  });

  it('"View all" expands in place: services (6 → 7), reviews (latest → all), offers (carousel → list)', async () => {
    seedDealers();
    seedDealerDetail('d1');
    await renderScreen(DealerDetailsScreen, { branchId: 'd1' });
    const services = await screen.findByTestId('dealer-services');
    expect(within(services).getAllByTestId(/^dealer-service-s\d$/)).toHaveLength(6);
    await fireEvent.press(screen.getByTestId('dealer-services-header-view-all'));
    expect(within(services).getAllByTestId(/^dealer-service-s\d$/)).toHaveLength(7);
    expect(screen.getByTestId('dealer-review-rv1')).toBeTruthy();
    expect(screen.queryByTestId('dealer-review-rv2')).toBeNull();
    await fireEvent.press(screen.getByTestId('dealer-reviews-header-view-all'));
    expect(screen.getByTestId('dealer-review-rv2')).toBeTruthy();
    expect(screen.getAllByTestId(/^dealer-offers-carousel-dot-\d$/)).toHaveLength(3);
    expect(screen.getByTestId('dealer-offers-header-count')).toHaveTextContent('3');
    await fireEvent.press(screen.getByTestId('dealer-offers-header-view-all'));
    expect(screen.queryByTestId('dealer-offers-carousel')).toBeNull();
    expect(screen.getByTestId('dealer-offer-o3')).toBeTruthy();
  });

  it('gallery: three thumbnails, the last "+9" (12 photos in total)', async () => {
    seedDealers();
    seedDealerDetail('d1');
    await renderScreen(DealerDetailsScreen, { branchId: 'd1' });
    expect(await screen.findByTestId('dealer-gallery-more')).toHaveTextContent('+9');
    expect(screen.getByTestId('dealer-gallery-header-count')).toHaveTextContent('12');
  });

  it('hours (the existing branch schedule) expand to the weekly list (chevron, expanded state)', async () => {
    const read = jest.spyOn(slotService, 'schedule').mockResolvedValue({
      hours: [1, 2, 3, 4, 5, 6].map(d => ({ dayOfWeek: d, from: '09:00', to: '19:00' })),
      holidays: [],
    });
    seedDealers();
    await renderScreen(DealerDetailsScreen, { branchId: 'd1' });
    await waitFor(() => expect(screen.getByTestId('dealer-today-hours')).toBeTruthy());
    const toggle = screen.getByTestId('dealer-hours-toggle');
    expect(screen.queryByTestId('dealer-week')).toBeNull();
    await fireEvent.press(toggle);
    const week = screen.getByTestId('dealer-week');
    expect(week).toHaveTextContent(/Monday9:00 AM - 7:00 PM/);
    expect(week).toHaveTextContent(new RegExp(`Sunday${t.closed}`));
    expect(screen.getByTestId('dealer-hours-toggle').props.accessibilityState).toMatchObject({ expanded: true });
    expect(read).toHaveBeenCalledWith('d1');
  });

  it('Directions opens the maps app; Share opens the share sheet', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    seedDealers();
    await renderScreen(DealerDetailsScreen, { branchId: 'd1' });
    await fireEvent.press(await screen.findByTestId('dealer-directions'));
    expect(open).toHaveBeenCalledWith('http://maps.apple.com/?daddr=17.4401,78.3489');
    await fireEvent.press(screen.getByTestId('dealer-share'));
    expect(share).toHaveBeenCalledWith({ message: t.shareMessage('MG Service Center - Gachibowli', 'Survey No. 112, Gachibowli, Hyderabad, 500032') });
  });

  it('heart only when a favourites source exists; it saves through that source', async () => {
    jest.spyOn(dealerFavouritesSource, 'read').mockResolvedValue([]);
    const toggle = jest.spyOn(dealerFavouritesSource, 'toggle').mockResolvedValue();
    seedDealers();
    await renderScreen(DealerDetailsScreen, { branchId: 'd1' });
    const heart = await screen.findByTestId('dealer-favourite');
    expect(heart.props.accessibilityLabel).toBe(t.favouriteA11y(false));
    await fireEvent.press(heart);
    await waitFor(() => expect(toggle).toHaveBeenCalledWith(TEST_UID, 'd1', true));
  });

  it('unknown branch: "no longer listed", no Book Now', async () => {
    seedDealers();
    await renderScreen(DealerDetailsScreen, { branchId: 'nope' });
    expect(await screen.findByTestId('dealer-not-found')).toHaveTextContent(t.notFound);
    expect(screen.queryByTestId('dealer-book')).toBeNull();
  });

  it('QA detail fixture keeps one rating source (no count of its own)', () => {
    expect(Object.keys(QA_DEALER_DETAIL)).not.toContain('rating');
  });
});
