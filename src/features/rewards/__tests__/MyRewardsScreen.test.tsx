import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { strings } from '@/constants/strings';
import { QA_REWARDS, QA_REWARDS_LONG } from '@/dev/QaLoyalty';
import { loyaltyKeys } from '@/features/common/queryKeys';
import MyRewardsScreen, { REWARDS_PAGE_SIZE } from '../MyRewardsScreen';
import { EMPTY_REWARDS, rewardsSource } from '../useRewards';
import { requestLog } from '../../../../test/msw/server';
import { TEST_UID, noRetry, renderScreen, resetSeeds, seed, signInTestUser } from '../../../../test/renderScreen';

const t = strings.myRewards;
const KEY = loyaltyKeys.rewards(TEST_UID);

beforeEach(() => {
  signInTestUser();
  requestLog.length = 0;
});
afterEach(() => {
  resetSeeds([KEY]);
  jest.restoreAllMocks();
});

describe('My Rewards', () => {
  it('not wired yet: no ledger, so the empty state ("No reward points yet.") and Redeem', async () => {
    await renderScreen(MyRewardsScreen);
    expect(await screen.findByTestId('rewards-empty')).toHaveTextContent(new RegExp(t.emptyTitle.replace('.', '\\.')));
    expect(screen.queryByTestId('rewards-summary')).toBeNull();
    expect(screen.queryByText(t.history)).toBeNull();
    expect(screen.getByTestId('rewards-redeem')).toBeTruthy();
  });

  it('Figma fixture: total (counted up to its final value), earned / redeemed, history with signed amounts', async () => {
    seed(KEY, QA_REWARDS);
    await renderScreen(MyRewardsScreen);
    const total = await screen.findByTestId('rewards-total');
    await waitFor(() => expect(total).toHaveTextContent('1,350'));
    expect(total.props.accessibilityLabel).toBe(t.totalA11y('1,350'));
    expect(screen.getByTestId('rewards-earned')).toHaveTextContent(/1,530/);
    expect(screen.getByTestId('rewards-redeemed')).toHaveTextContent(/180/);
    expect(screen.getByTestId('rewards-history-header-count')).toHaveTextContent('5');
    expect(screen.getByTestId('reward-h1')).toHaveTextContent(/24 Nov 2026/);
    expect(screen.getByTestId('reward-h1')).toHaveTextContent(/Periodic service completed/);
    expect(screen.getByTestId('reward-h1-amount')).toHaveTextContent('+180');
    expect(screen.getByTestId('reward-h5-amount')).toHaveTextContent('-180');
    // The sign carries the meaning (never colour only).
    expect(screen.getByTestId('reward-h5').props.accessibilityLabel).toBe(t.entryA11y('10 Nov 2026', 'Reward redeemed', '-180'));
    expect(screen.getByTestId('rewards-note')).toHaveTextContent(t.note);
  });

  it('Redeem Rewards only shows "Coming soon": no request, no navigation', async () => {
    seed(KEY, QA_REWARDS);
    await renderScreen(MyRewardsScreen);
    await fireEvent.press(await screen.findByTestId('rewards-redeem'));
    expect(await screen.findByTestId('rewards-redeem-sheet-body')).toHaveTextContent(t.redeemSoonBody);
    expect(screen.getByTestId('my-rewards')).toBeTruthy();
    expect(requestLog).toHaveLength(0);
    await fireEvent.press(screen.getByTestId('rewards-redeem-sheet-ok'));
    await waitFor(() => expect(screen.queryByTestId('rewards-redeem-sheet-body')).toBeNull());
  });

  it('unknown totals: those cards hide; the history still shows', async () => {
    seed(KEY, { ...QA_REWARDS, totalPoints: null, earned: null, redeemed: null });
    await renderScreen(MyRewardsScreen);
    expect(await screen.findByTestId('rewards-history')).toBeTruthy();
    expect(screen.queryByTestId('rewards-summary')).toBeNull();
    expect(screen.queryByTestId('rewards-earned')).toBeNull();
  });

  it('search and filter (earned / redeemed)', async () => {
    seed(KEY, QA_REWARDS);
    await renderScreen(MyRewardsScreen);
    await fireEvent.changeText(await screen.findByTestId('rewards-search'), 'referral');
    expect(screen.getByTestId('reward-h3')).toBeTruthy();
    expect(screen.queryByTestId('reward-h1')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('rewards-search'), '');
    await fireEvent.press(screen.getByTestId('rewards-search-filter'));
    await fireEvent.press(await screen.findByTestId('rewards-filter-sheet-redeemed'));
    expect(screen.getByTestId('reward-h5')).toBeTruthy();
    expect(screen.queryByTestId('reward-h1')).toBeNull();
    expect(screen.getByTestId('rewards-search-filter-badge')).toHaveTextContent('1');
  });

  it('loading: skeletons', async () => {
    jest.spyOn(rewardsSource, 'read').mockReturnValue(new Promise(() => undefined));
    await renderScreen(MyRewardsScreen);
    expect(await screen.findByTestId('rewards-loading')).toBeTruthy();
  });

  it('error: retry loads the data', async () => {
    noRetry(KEY);
    jest.spyOn(rewardsSource, 'read').mockRejectedValueOnce(new Error('boom')).mockResolvedValue(QA_REWARDS);
    await renderScreen(MyRewardsScreen);
    await fireEvent.press(await screen.findByTestId('rewards-error-retry'));
    expect(await screen.findByTestId('reward-h1')).toBeTruthy();
  });

  it('large numbers: 1,234,567 total, thousands separators, pages of 25', async () => {
    seed(KEY, QA_REWARDS_LONG);
    await renderScreen(MyRewardsScreen);
    await waitFor(() => expect(screen.getByTestId('rewards-total')).toHaveTextContent('1,234,567'));
    expect(screen.getByTestId('reward-hl0-amount')).toHaveTextContent('+123,456');
    expect(screen.getByTestId('reward-hl3-amount')).toHaveTextContent('-99,999');
    const history = screen.getByTestId('rewards-history');
    expect(within(history).getAllByTestId(/^reward-hl\d+$/)).toHaveLength(REWARDS_PAGE_SIZE);
    await fireEvent.press(screen.getByTestId('rewards-more'));
    await waitFor(() => expect(within(history).getAllByTestId(/^reward-hl\d+$/)).toHaveLength(30));
  });

  it('empty source: the empty state', async () => {
    seed(KEY, EMPTY_REWARDS);
    await renderScreen(MyRewardsScreen);
    expect(await screen.findByTestId('rewards-empty')).toBeTruthy();
  });
});
