import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import giftImage from '@/assets/images/loyalty/rewards-gift.webp';
import Bell from '@/assets/icons/dashboard/bell.svg';
import Gift from '@/assets/icons/dashboard/gift.svg';
import AppText from '@/components/AppText';
import LightScreen from '@/components/LightScreen';
import LinkButton from '@/components/LinkButton';
import PrimaryButton from '@/components/PrimaryButton';
import { strings } from '@/constants/strings';
import Card from '@/features/common/Card';
import ComingSoonSheet from '@/features/common/ComingSoonSheet';
import CountUp from '@/features/common/CountUp';
import FilterSheet from '@/features/common/FilterSheet';
import { formatNumber } from '@/features/common/format';
import HeaderIconButton from '@/features/common/HeaderIconButton';
import { MAX_STAGGERED_ROWS, sidePadding } from '@/features/common/layout';
import { Enter, RowEnter, ScreenMotion } from '@/features/common/motion';
import SearchFilterRow from '@/features/common/SearchFilterRow';
import SectionHeader from '@/features/common/SectionHeader';
import { SkeletonBlock, SkeletonList } from '@/features/common/Skeleton';
import { EmptyState, ErrorRetry } from '@/features/common/StateViews';
import type { TabScreenProps } from '@/navigation/types';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import RewardRow from './RewardRow';
import { filterRewards, REWARD_KINDS, type RewardKind } from './rewardsList';
import { useRewards } from './useRewards';

const t = strings.myRewards;
export const REWARDS_PAGE_SIZE = 25;
const GIFT_ASPECT = 480 / 362;

/** The gift illustration: 36% of the card, at most 150pt; the text column takes the rest (never under it). */
const giftWidth = (screen: number) => Math.min(150, Math.round((screen - 2 * sidePadding(screen)) * 0.36));

function Stat({ value, label, testID }: { value: number; label: string; testID: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Card style={styles.stat} testID={testID}>
      <View accessible accessibilityLabel={`${formatNumber(value)} ${label}`}>
        <AppText variant="sectionTitle" color="loyalty.heading" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {formatNumber(value)}
        </AppText>
        <AppText variant="body" color="loyalty.grey" numberOfLines={2} style={styles.statLabel}>
          {label}
        </AppText>
      </View>
    </Card>
  );
}

/** My Rewards (design/new-screens/frames/my-rewards.png). Data: useRewards (one adapter). Redeem: Coming soon only. */
export function MyRewardsView({ onBack }: { onBack: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { width } = useWindowDimensions();
  const side = sidePadding(width);
  const { data, isLoading, error, refetch } = useRewards();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<RewardKind | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sheet, setSheet] = useState<null | 'redeem' | 'bell'>(null);
  const [pages, setPages] = useState(1);
  useEffect(() => setPages(1), [query, kind]);

  const firstLoad = useRef(true);
  const animateRows = firstLoad.current;
  useEffect(() => {
    if (!isLoading && data.history.length > 0) {
      firstLoad.current = false;
    }
  }, [isLoading, data.history.length]);

  const filtered = useMemo(() => filterRewards(data.history, query, kind), [data.history, query, kind]);
  const visible = filtered.slice(0, pages * REWARDS_PAGE_SIZE);
  const hasStats = data.earned !== null || data.redeemed !== null;
  const empty = data.totalPoints === null && !hasStats && data.history.length === 0;
  const gift = giftWidth(width);

  return (
    <LightScreen
      testID="my-rewards"
      title={t.title}
      onBack={onBack}
      aboveTabs
      paddingH={side}
      headerRight={<HeaderIconButton testID="rewards-bell" icon={Bell} onPress={() => setSheet('bell')} accessibilityLabel={strings.loyalty.notificationsA11y} />}
      footer={
        <View>
          <AppText testID="rewards-note" variant="body" color="loyalty.text" style={styles.note}>
            {t.note}
          </AppText>
          <PrimaryButton
            testID="rewards-redeem"
            label={t.redeem}
            onPress={() => setSheet('redeem')}
            showArrow={false}
            icon={<Gift width={22} height={22} color={colors.primary.contrastText} />}
          />
        </View>
      }
    >
      {isLoading ? (
        <View testID="rewards-loading">
          <SkeletonBlock height={128} radius={16} />
          <View style={styles.stats}>
            <SkeletonBlock height={84} radius={16} style={styles.flex} />
            <SkeletonBlock height={84} radius={16} style={styles.flex} />
          </View>
          <View style={styles.section}>
            <SkeletonList rows={4} />
          </View>
        </View>
      ) : error ? (
        <ErrorRetry testID="rewards-error" onRetry={refetch} />
      ) : empty ? (
        <EmptyState testID="rewards-empty" title={t.emptyTitle} body={t.emptyBody} />
      ) : (
        <>
          {data.totalPoints !== null && (
            <Enter>
              <View testID="rewards-summary" style={styles.summary}>
                <LinearGradient
                  colors={[colors.loyalty.summaryStart, colors.loyalty.summaryEnd]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.summaryText}>
                  <View style={styles.summaryLabel}>
                    <Gift width={24} height={24} color={colors.loyalty.title} />
                    <AppText variant="smallStrong" color="loyalty.title" numberOfLines={1} style={styles.flexShrink}>
                      {t.summaryLabel}
                    </AppText>
                  </View>
                  <CountUp
                    testID="rewards-total"
                    value={data.totalPoints}
                    accessibilityLabel={t.totalA11y(formatNumber(data.totalPoints))}
                    variant="heroWelcome"
                    color="loyalty.heading"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.5}
                    style={styles.total}
                  />
                  <AppText variant="body" color="loyalty.grey" numberOfLines={2}>
                    {t.total}
                  </AppText>
                </View>
                <Image
                  source={giftImage}
                  style={{ width: gift, height: gift / GIFT_ASPECT }}
                  resizeMode="contain"
                  accessibilityIgnoresInvertColors
                  importantForAccessibility="no"
                />
              </View>
            </Enter>
          )}

          {hasStats && (
            <Enter delay={60} style={styles.stats}>
              {data.earned !== null && <Stat testID="rewards-earned" value={data.earned} label={t.earned} />}
              {data.redeemed !== null && <Stat testID="rewards-redeemed" value={data.redeemed} label={t.redeemed} />}
            </Enter>
          )}

          {data.history.length > 0 && (
            <Enter delay={120} style={styles.section} testID="rewards-history">
              <SectionHeader title={t.history} count={data.history.length} testID="rewards-history-header" />
              <View style={styles.search}>
                <SearchFilterRow
                  testID="rewards-search"
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t.searchPlaceholder}
                  accessibilityLabel={t.searchA11y}
                  onFilter={() => setFilterOpen(true)}
                  activeFilters={kind ? 1 : 0}
                />
              </View>
              {visible.length === 0 ? (
                <EmptyState
                  testID="rewards-no-results"
                  title={strings.loyalty.noResults}
                  action={{ label: strings.loyalty.clearSearch, onPress: () => { setQuery(''); setKind(null); } }}
                />
              ) : (
                <Card style={styles.list}>
                  {visible.map((e, i) => (
                    <RowEnter key={e.id} animate={animateRows && i < MAX_STAGGERED_ROWS} index={i}>
                      <RewardRow item={e} last={i === visible.length - 1} />
                    </RowEnter>
                  ))}
                </Card>
              )}
              {filtered.length > visible.length && <LinkButton testID="rewards-more" label={strings.loyalty.showMore} onPress={() => setPages(p => p + 1)} />}
            </Enter>
          )}
        </>
      )}

      <FilterSheet
        testID="rewards-filter-sheet"
        visible={filterOpen}
        title={strings.loyalty.filter}
        options={REWARD_KINDS.map(k => ({ key: k, label: t.kinds[k] }))}
        selected={kind ? [kind] : []}
        onChange={keys => setKind((keys[0] as RewardKind | undefined) ?? null)}
        onClose={() => setFilterOpen(false)}
      />
      {/* Redeem is on hold: the sheet only informs (no redeem call, no navigation). */}
      <ComingSoonSheet
        testID={sheet === 'redeem' ? 'rewards-redeem-sheet' : 'rewards-bell-sheet'}
        visible={sheet !== null}
        body={sheet === 'redeem' ? t.redeemSoonBody : undefined}
        onClose={() => setSheet(null)}
      />
    </LightScreen>
  );
}

/** The Rewards tab. Back returns to the previous tab (the tab navigator's back behaviour). */
export default function MyRewardsScreen({ navigation }: TabScreenProps<'RewardsTab'>) {
  return (
    <ScreenMotion>
      <MyRewardsView onBack={() => navigation.goBack()} />
    </ScreenMotion>
  );
}

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    flexShrink: { flexShrink: 1 },
    summary: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 128,
      paddingLeft: 18,
      paddingRight: 8,
      paddingVertical: 14,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.loyalty.summaryBorder,
      overflow: 'hidden',
    },
    summaryText: { flex: 1, minWidth: 0, marginRight: 8 },
    summaryLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    total: { marginTop: 10, marginBottom: 2 },
    stats: { flexDirection: 'row', gap: 12, marginTop: 12 },
    stat: { flex: 1, minWidth: 0, paddingHorizontal: 16, paddingVertical: 14 },
    statLabel: { marginTop: 2 },
    section: { marginTop: 24 },
    search: { marginTop: 12, marginBottom: 16 },
    list: { paddingHorizontal: 16 },
    note: { textAlign: 'center', marginBottom: 16 },
  });
