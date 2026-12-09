import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Share } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import HapticFeedback from 'react-native-haptic-feedback';
import { strings } from '@/constants/strings';
import { QA_REFERRAL, QA_REFERRAL_LONG } from '@/dev/QaLoyalty';
import { loyaltyKeys } from '@/features/common/queryKeys';
import ReferFriendScreen, { REFERRALS_PAGE_SIZE } from '../ReferFriendScreen';
import { COPIED_MS } from '../ReferralCodeBox';
import { EMPTY_REFERRAL, referralSource } from '../useReferral';
import { TEST_UID, noRetry, renderScreen, resetSeeds, seed, signInTestUser } from '../../../../test/renderScreen';

const t = strings.referFriend;
const KEY = loyaltyKeys.referral(TEST_UID);

beforeEach(() => {
  signInTestUser();
  jest.clearAllMocks();
});
afterEach(() => {
  resetSeeds([KEY]);
  jest.restoreAllMocks();
});

describe('Refer a Friend', () => {
  it('not wired yet: the source returns nothing, so no code, points or list (empty state)', async () => {
    await renderScreen(ReferFriendScreen);
    expect(await screen.findByTestId('refer-empty')).toBeTruthy();
    expect(screen.queryByTestId('referral-code')).toBeNull();
    expect(screen.queryByTestId('refer-share')).toBeNull();
  });

  it('Figma fixture: headline with the points from data, the code, the referrals with Joined / Invited, the note', async () => {
    seed(KEY, QA_REFERRAL);
    await renderScreen(ReferFriendScreen);
    expect(await screen.findByTestId('refer-headline')).toHaveTextContent(`${t.headline}${t.headlineEarn}${t.points('100')}`);
    expect(screen.getByText(t.subcopy)).toBeTruthy();
    expect(screen.getByTestId('referral-code')).toHaveTextContent('STR6TTAWW');
    expect(screen.getByTestId('refer-referrals-header-count')).toHaveTextContent('2');
    expect(screen.getByTestId('referral-r1')).toHaveTextContent(/Sumanth/);
    expect(screen.getByTestId('referral-r1')).toHaveTextContent(/\+91 70754 40018/);
    expect(screen.getByTestId('referral-r1-status')).toHaveTextContent(t.status.joined);
    expect(screen.getByTestId('referral-r2-status')).toHaveTextContent(t.status.invited);
    // Status is never colour-only: the row's label says it.
    expect(screen.getByTestId('referral-r2').props.accessibilityLabel).toContain(t.status.invited);
    expect(screen.getByTestId('refer-note')).toHaveTextContent(t.note('100'));
    expect(screen.getByTestId('refer-share')).toBeTruthy();
  });

  it('Copy Code: clipboard + haptic, "Copied" for 2s, then "Copy Code" again', async () => {
    jest.useFakeTimers();
    try {
      seed(KEY, QA_REFERRAL);
      await renderScreen(ReferFriendScreen);
      const copy = await screen.findByTestId('referral-copy');
      expect(copy).toHaveTextContent(t.copy);
      await fireEvent.press(copy);
      expect(Clipboard.setString).toHaveBeenCalledWith('STR6TTAWW');
      expect(HapticFeedback.trigger).toHaveBeenCalled();
      expect(screen.getByTestId('referral-copy')).toHaveTextContent(t.copied);
      expect(screen.getByTestId('referral-copy').props.accessibilityLabel).toBe(t.copiedA11y);
      await act(async () => {
        jest.advanceTimersByTime(COPIED_MS);
      });
      expect(screen.getByTestId('referral-copy')).toHaveTextContent(t.copy);
    } finally {
      jest.useRealTimers();
    }
  });

  it('Share with Friends: the native share sheet with the message constant', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    seed(KEY, QA_REFERRAL);
    await renderScreen(ReferFriendScreen);
    await fireEvent.press(await screen.findByTestId('refer-share'));
    expect(share).toHaveBeenCalledWith({ message: t.shareMessage('STR6TTAWW') });
  });

  it('no code: no code box, no Share button, a short note instead', async () => {
    seed(KEY, { ...QA_REFERRAL, code: null });
    await renderScreen(ReferFriendScreen);
    expect(await screen.findByTestId('refer-no-code')).toHaveTextContent(t.noCode);
    expect(screen.queryByTestId('referral-code')).toBeNull();
    expect(screen.queryByTestId('refer-share')).toBeNull();
    expect(screen.queryByTestId('refer-note')).toBeNull();
  });

  it('points unknown: no number anywhere (never a made-up value)', async () => {
    seed(KEY, { ...QA_REFERRAL, rewardPoints: null });
    await renderScreen(ReferFriendScreen);
    expect(await screen.findByTestId('refer-headline')).toHaveTextContent(`${t.headline}${t.headlineEnd}`);
    expect(screen.queryByText(t.subcopy)).toBeNull();
    expect(screen.queryByTestId('refer-note')).toBeNull();
  });

  it('empty: the empty state, no "Your referrals" heading or search', async () => {
    seed(KEY, EMPTY_REFERRAL);
    await renderScreen(ReferFriendScreen);
    expect(await screen.findByTestId('refer-empty')).toHaveTextContent(t.emptyTitle);
    expect(screen.queryByText(t.referrals)).toBeNull();
    expect(screen.queryByTestId('refer-search')).toBeNull();
  });

  it('loading: skeletons', async () => {
    jest.spyOn(referralSource, 'read').mockReturnValue(new Promise(() => undefined));
    await renderScreen(ReferFriendScreen);
    expect(await screen.findByTestId('refer-list-loading')).toBeTruthy();
    expect(screen.getByTestId('refer-code-loading')).toBeTruthy();
  });

  it('error: retry loads the data', async () => {
    noRetry(KEY);
    const read = jest.spyOn(referralSource, 'read').mockRejectedValueOnce(new Error('boom')).mockResolvedValue(QA_REFERRAL);
    await renderScreen(ReferFriendScreen);
    expect(await screen.findByTestId('refer-error')).toHaveTextContent(new RegExp(strings.loyalty.loadError));
    expect(read).toHaveBeenCalledWith(TEST_UID);
    await fireEvent.press(screen.getByTestId('refer-error-retry'));
    expect(await screen.findByTestId('referral-r1')).toBeTruthy();
  });

  it('search by name / phone, filter by status (badge + a11y count), clear', async () => {
    seed(KEY, QA_REFERRAL);
    await renderScreen(ReferFriendScreen);
    await fireEvent.changeText(await screen.findByTestId('refer-search'), 'char');
    expect(screen.queryByTestId('referral-r1')).toBeNull();
    expect(screen.getByTestId('referral-r2')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('refer-search'), '70754');
    expect(screen.getByTestId('referral-r1')).toBeTruthy();
    expect(screen.queryByTestId('referral-r2')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('refer-search'), '');
    await fireEvent.press(screen.getByTestId('refer-search-filter'));
    await fireEvent.press(await screen.findByTestId('refer-filter-sheet-invited'));
    expect(screen.queryByTestId('referral-r1')).toBeNull();
    expect(screen.getByTestId('refer-search-filter-badge')).toHaveTextContent('1');
    expect(screen.getByTestId('refer-search-filter').props.accessibilityLabel).toBe(strings.loyalty.filterA11y(1));
    await fireEvent.changeText(screen.getByTestId('refer-search'), 'sumanth');
    await fireEvent.press(await screen.findByTestId('refer-no-results-action'));
    expect(screen.getByTestId('referral-r1')).toBeTruthy();
    expect(screen.getByTestId('referral-r2')).toBeTruthy();
  });

  it('long data: 40-char code, long name, 99,999 points, pages of 25', async () => {
    seed(KEY, QA_REFERRAL_LONG);
    await renderScreen(ReferFriendScreen);
    expect(await screen.findByTestId('refer-headline')).toHaveTextContent(new RegExp(t.points('99,999')));
    expect(screen.getByTestId('referral-code')).toHaveTextContent(QA_REFERRAL_LONG.code!);
    const list = screen.getByTestId('refer-referrals');
    expect(within(list).getAllByTestId(/^referral-rl\d+$/)).toHaveLength(REFERRALS_PAGE_SIZE);
    await fireEvent.press(screen.getByTestId('refer-more'));
    await waitFor(() => expect(within(list).getAllByTestId(/^referral-rl\d+$/)).toHaveLength(30));
    expect(screen.queryByTestId('refer-more')).toBeNull();
  });

  it('bell: the "Coming soon" sheet, nothing else', async () => {
    seed(KEY, QA_REFERRAL);
    await renderScreen(ReferFriendScreen);
    await fireEvent.press(await screen.findByTestId('refer-bell'));
    expect(await screen.findByTestId('refer-bell-sheet-body')).toHaveTextContent(strings.loyalty.comingSoonBody);
  });
});
