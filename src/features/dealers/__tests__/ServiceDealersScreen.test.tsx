import { StyleSheet } from 'react-native';
import * as RN from 'react-native';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { strings } from '@/constants/strings';
import { QA_DEALERS, QA_DEALERS_LONG, QA_DEALER_EXTRAS_LONG, seedDealers } from '@/dev/QaLoyalty';
import { loyaltyKeys } from '@/features/common/queryKeys';
import { queryKeys } from '@/hooks/api/queryKeys';
import { catalogService } from '@/services/catalogService';
import ServiceDealersScreen, { DEALERS_PAGE_SIZE } from '../ServiceDealersScreen';
import { noRetry, renderScreen, resetSeeds, signInTestUser } from '../../../../test/renderScreen';

const t = strings.dealers;
const KEYS = [queryKeys.bookingCentres(), loyaltyKeys.dealerExtras(), loyaltyKeys.dealerBanners()];
const listData = () => screen.getByTestId('dealers-list').props.data as { branchId: string }[];

beforeEach(signInTestUser);
afterEach(() => {
  resetSeeds(KEYS);
  jest.restoreAllMocks();
});

describe('Service Dealers', () => {
  it('centres only (no extras, no banners): the centre name only, address, Multi Brand where true; no rating / offer chips, no banner', async () => {
    seedDealers({ extras: {}, banners: [] });
    await renderScreen(ServiceDealersScreen);
    const card = await screen.findByTestId('dealer-d3');
    expect(screen.getByTestId('dealer-d3-name')).toHaveTextContent('Goodyear Autocar', { exact: true });
    expect(card).toHaveTextContent(/Madhapur Main Road, Hyderabad, 500032/);
    expect(screen.getByTestId('dealer-d3-multibrand')).toBeTruthy();
    expect(screen.queryByTestId('dealer-d1-multibrand')).toBeNull();
    expect(screen.queryByTestId('dealer-d1-rating')).toBeNull();
    expect(screen.queryByTestId('dealer-d1-offer')).toBeNull();
    expect(screen.queryByTestId('dealer-d1-distance')).toBeNull(); // no location yet
    expect(screen.queryByTestId('dealers-banners')).toBeNull();
    // Sorts without data are not offered.
    expect(screen.getByTestId('dealers-sort-best')).toBeTruthy();
    expect(screen.getByTestId('dealers-sort-nearest')).toBeTruthy();
    expect(screen.queryByTestId('dealers-sort-topRated')).toBeNull();
    expect(screen.queryByTestId('dealers-sort-offers')).toBeNull();
    expect(screen.getByTestId('dealers-found-count')).toHaveTextContent(String(QA_DEALERS.length));
  });

  it('Figma fixture: banner with 3 dots, every chip from data, four sort chips (Best match selected)', async () => {
    seedDealers();
    await renderScreen(ServiceDealersScreen);
    expect(await screen.findByTestId('dealers-banners')).toBeTruthy();
    expect(screen.getAllByTestId(/^dealers-banners-dot-\d$/)).toHaveLength(3);
    expect(screen.getByTestId('dealers-banners-dot-0').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('dealer-d1-authorised')).toHaveTextContent(t.authorised);
    expect(screen.getByTestId('dealer-d1-rating')).toHaveTextContent('4.6 (320)');
    expect(screen.getByTestId('dealer-d1-offer')).toHaveTextContent('10% off on General Service');
    expect(screen.getByTestId('dealer-d2-certified')).toHaveTextContent(t.certified);
    expect(screen.getByTestId('dealer-d1').props.accessibilityLabel).toContain(t.ratingA11y('4.6', '320'));
    for (const key of ['best', 'nearest', 'topRated', 'offers']) {
      expect(screen.getByTestId(`dealers-sort-${key}`)).toBeTruthy();
    }
    expect(screen.getByTestId('dealers-sort-best').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('banner dots: a tap selects that page', async () => {
    seedDealers();
    await renderScreen(ServiceDealersScreen);
    await fireEvent.press(await screen.findByTestId('dealers-banners-dot-2'));
    expect(screen.getByTestId('dealers-banners-dot-2').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('Top rated: by average, then count; rows without a rating last', async () => {
    seedDealers();
    await renderScreen(ServiceDealersScreen);
    await fireEvent.press(await screen.findByTestId('dealers-sort-topRated'));
    expect(listData().slice(0, 5).map(d => d.branchId)).toEqual(['d1', 'd4', 'd2', 'd3', 'd5']);
    expect(screen.getByTestId('dealers-sort-topRated').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('filter: options from data, multi-select, badge + a11y count', async () => {
    seedDealers();
    await renderScreen(ServiceDealersScreen);
    await fireEvent.press(await screen.findByTestId('dealers-filter'));
    await fireEvent.press(await screen.findByTestId('dealers-filter-sheet-authorised'));
    expect(listData().map(d => d.branchId)).toEqual(['d4', 'd1']); // Best match: by name (Mahindra, MG)
    expect(screen.getByTestId('dealers-filter-dot')).toBeTruthy(); // the My Bookings active dot
    expect(screen.getByTestId('dealers-filter').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('dealers-filter').props.accessibilityValue).toEqual({ text: strings.myBookings.filterActiveA11y(1) });
    expect(screen.getByTestId('dealers-found-count')).toHaveTextContent('2');
  });

  it('search by name / area; no match → empty state with clear', async () => {
    seedDealers();
    await renderScreen(ServiceDealersScreen);
    await fireEvent.changeText(await screen.findByTestId('dealers-search'), 'gachibowli');
    expect(listData().map(d => d.branchId)).toEqual(['d1']);
    await fireEvent.changeText(screen.getByTestId('dealers-search'), 'zzz');
    expect(await screen.findByTestId('dealers-empty')).toHaveTextContent(new RegExp(t.emptyTitle));
    await fireEvent.press(screen.getByTestId('dealers-empty-action'));
    expect(listData()).toHaveLength(DEALERS_PAGE_SIZE);
  });

  it('infinite scroll: pages of 20 with "Loading more dealers…" until the end', async () => {
    seedDealers();
    await renderScreen(ServiceDealersScreen);
    await screen.findByTestId('dealer-d1');
    expect(listData()).toHaveLength(DEALERS_PAGE_SIZE);
    expect(screen.getByTestId('dealers-loading-more')).toHaveTextContent(t.loadingMore);
    await fireEvent(screen.getByTestId('dealers-list'), 'endReached');
    expect(listData()).toHaveLength(40);
    await fireEvent(screen.getByTestId('dealers-list'), 'endReached');
    expect(listData()).toHaveLength(QA_DEALERS.length);
    expect(screen.queryByTestId('dealers-loading-more')).toBeNull();
  });

  it('Change Location (existing device-location helper): distances appear; Nearest sorts by them', async () => {
    seedDealers();
    await renderScreen(ServiceDealersScreen);
    await fireEvent.press(await screen.findByTestId('dealers-change-location'));
    expect(await screen.findByTestId('dealer-d3-distance')).toHaveTextContent(/km/);
    await fireEvent.press(screen.getByTestId('dealers-sort-nearest'));
    expect(listData()[0].branchId).toBe('d3'); // closest to the mocked position (17.4486, 78.3908)
  });

  it('a pressed card gets the selected state', async () => {
    seedDealers();
    await renderScreen(ServiceDealersScreen);
    await fireEvent.press(await screen.findByTestId('dealer-d2'));
    expect(screen.getByTestId('dealer-d2').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('long name / address and six chips render (wrap row, every chip present)', async () => {
    seedDealers({ centres: QA_DEALERS_LONG, extras: QA_DEALER_EXTRAS_LONG });
    await renderScreen(ServiceDealersScreen);
    await fireEvent.press(await screen.findByTestId('dealers-change-location'));
    const card = await screen.findByTestId('dealer-l1');
    for (const chip of ['authorised', 'certified', 'multibrand', 'rating', 'distance', 'offer']) {
      expect(within(card).getByTestId(`dealer-l1-${chip}`)).toBeTruthy();
    }
    expect(screen.getByTestId('dealer-l1-rating')).toHaveTextContent('5.0 (123,456)');
  });

  it('loading skeleton; error with retry', async () => {
    noRetry(queryKeys.bookingCentres());
    // The first read stays pending until the skeleton has been seen, then fails. (An immediate rejection
    // made "loading" last one setTimeout(0) tick, React Query's notify scheduler, so under CPU load the
    // error could already be on screen when the skeleton was asserted.)
    let fail: (e: Error) => void = () => undefined;
    const read = jest
      .spyOn(catalogService, 'centres')
      .mockImplementationOnce(() => new Promise<never>((_, reject) => (fail = reject)))
      .mockResolvedValue(QA_DEALERS.slice(0, 2));
    await renderScreen(ServiceDealersScreen);
    expect(screen.getByTestId('dealers-loading')).toBeTruthy();
    await act(async () => fail(new Error('boom')));
    await fireEvent.press(await screen.findByTestId('dealers-error-retry'));
    await waitFor(() => expect(listData()).toHaveLength(2));
    expect(read).toHaveBeenCalledTimes(2);
  });
});

describe('Service Dealers: search + filter on one row', () => {
  it('narrow phone (320 pt): search ~90% (flex), filter ≥ 44×44 on the SAME row, ≤ 15% of the width', async () => {
    jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 320, height: 568, scale: 2, fontScale: 1 });
    seedDealers();
    await renderScreen(ServiceDealersScreen);
    const row = await screen.findByTestId('dealers-search-row');
    const filter = within(row).getByTestId('dealers-filter');
    within(row).getByTestId('dealers-search');
    expect(StyleSheet.flatten(row.props.style)).toMatchObject({ flexDirection: 'row' });
    const button = StyleSheet.flatten(typeof filter.props.style === 'function' ? filter.props.style({ pressed: false }) : filter.props.style);
    expect(button.width).toBeGreaterThanOrEqual(44);
    expect(button.height).toBeGreaterThanOrEqual(44);
    expect(button.width / 320).toBeLessThanOrEqual(0.15);
    const search = StyleSheet.flatten((row.children[0] as unknown as { props: { style: object } }).props.style);
    expect(search).toMatchObject({ flex: 1, minWidth: 0 });
    // Nothing else in the "Found" row any more.
    expect(screen.queryAllByTestId('dealers-filter')).toHaveLength(1);
  });
});
