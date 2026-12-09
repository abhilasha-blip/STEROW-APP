import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Share, StyleSheet, View } from 'react-native';
import heroImage from '@/assets/images/loyalty/refer-friends-hero.webp';
import Bell from '@/assets/icons/dashboard/bell.svg';
import ShareNodes from '@/assets/icons/loyalty/share-nodes.svg';
import AppText from '@/components/AppText';
import LightScreen from '@/components/LightScreen';
import LinkButton from '@/components/LinkButton';
import PrimaryButton from '@/components/PrimaryButton';
import { strings } from '@/constants/strings';
import Card from '@/features/common/Card';
import ComingSoonSheet from '@/features/common/ComingSoonSheet';
import FilterSheet from '@/features/common/FilterSheet';
import { formatNumber } from '@/features/common/format';
import HeaderIconButton from '@/features/common/HeaderIconButton';
import { MAX_STAGGERED_ROWS, useSidePadding } from '@/features/common/layout';
import { Enter, RowEnter, ScreenMotion } from '@/features/common/motion';
import SearchFilterRow from '@/features/common/SearchFilterRow';
import SectionHeader from '@/features/common/SectionHeader';
import { SkeletonBlock, SkeletonList } from '@/features/common/Skeleton';
import { EmptyState, ErrorRetry } from '@/features/common/StateViews';
import type { HomeStackScreenProps } from '@/navigation/types';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { logger } from '@/utils/logger';
import ReferralCodeBox from './ReferralCodeBox';
import ReferralRow from './ReferralRow';
import { filterReferrals, REFERRAL_STATUSES } from './referralList';
import { useReferral, type ReferralStatus } from './useReferral';

const t = strings.referFriend;
export const REFERRALS_PAGE_SIZE = 25;
const HERO_ASPECT = 900 / 671;

export async function shareReferralCode(code: string) {
  try {
    await Share.share({ message: t.shareMessage(code) });
  } catch (e) {
    logger.warn('referral share failed', e);
  }
}

/** Refer a Friend (design/new-screens/frames/refer-a-friend.png). Data: useReferral (one adapter). */
export function ReferFriendView({ onBack }: { onBack: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const side = useSidePadding();
  const { data, isLoading, error, refetch } = useReferral();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<ReferralStatus | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [pages, setPages] = useState(1);
  useEffect(() => setPages(1), [query, status]);

  // Rows fade in on the list's first load only.
  const firstLoad = useRef(true);
  const animateRows = firstLoad.current;
  useEffect(() => {
    if (!isLoading && data.referrals.length > 0) {
      firstLoad.current = false;
    }
  }, [isLoading, data.referrals.length]);

  const filtered = useMemo(() => filterReferrals(data.referrals, query, status), [data.referrals, query, status]);
  const visible = filtered.slice(0, pages * REFERRALS_PAGE_SIZE);
  const points = data.rewardPoints !== null && data.rewardPoints > 0 ? formatNumber(data.rewardPoints) : null;
  const code = data.code?.trim() || null;

  return (
    <LightScreen
      testID="refer-friend"
      title={t.title}
      onBack={onBack}
      aboveTabs
      paddingH={side}
      headerRight={<HeaderIconButton testID="refer-bell" icon={Bell} onPress={() => setBellOpen(true)} accessibilityLabel={strings.loyalty.notificationsA11y} />}
      footer={
        code ? (
          <PrimaryButton
            testID="refer-share"
            label={t.share}
            accessibilityLabel={t.shareA11y}
            onPress={() => shareReferralCode(code)}
            showArrow={false}
            icon={<ShareNodes width={22} height={22} color={colors.primary.contrastText} />}
          />
        ) : undefined
      }
    >
      <Enter>
        <Card style={styles.hero} testID="refer-hero">
          <Image source={heroImage} style={styles.heroImage} resizeMode="cover" accessibilityIgnoresInvertColors importantForAccessibility="no" />
          <View style={styles.heroBody}>
            <AppText testID="refer-headline" variant="bannerTitle" color="loyalty.heading" accessibilityRole="header">
              {t.headline}
              {points ? (
                <>
                  {t.headlineEarn}
                  <AppText variant="bannerTitle" color="loyalty.accent" style={styles.points}>
                    {t.points(points)}
                  </AppText>
                </>
              ) : (
                t.headlineEnd
              )}
            </AppText>
            {!!points && (
              <AppText variant="body" color="loyalty.grey" style={styles.subcopy}>
                {t.subcopy}
              </AppText>
            )}
            {isLoading ? (
              <View style={styles.codeSection} testID="refer-code-loading">
                <SkeletonBlock width="45%" height={16} />
                <SkeletonBlock height={48} style={styles.codeSkeleton} />
              </View>
            ) : code ? (
              <View style={styles.codeSection}>
                <AppText variant="cardTitle" color="loyalty.heading" style={styles.codeLabel}>
                  {t.codeLabel}
                </AppText>
                <ReferralCodeBox code={code} />
              </View>
            ) : !error ? (
              <AppText testID="refer-no-code" variant="body" color="loyalty.grey" style={styles.codeSection}>
                {t.noCode}
              </AppText>
            ) : null}
          </View>
        </Card>
      </Enter>

      <Enter delay={120} style={styles.section}>
        {isLoading ? (
          <SkeletonList testID="refer-list-loading" />
        ) : error ? (
          <ErrorRetry testID="refer-error" onRetry={refetch} />
        ) : data.referrals.length === 0 ? (
          <EmptyState testID="refer-empty" title={t.emptyTitle} body={code ? t.emptyBody : undefined} />
        ) : (
          <View testID="refer-referrals">
            <SectionHeader title={t.referrals} count={data.referrals.length} testID="refer-referrals-header" />
            <View style={styles.search}>
              <SearchFilterRow
                testID="refer-search"
                value={query}
                onChangeText={setQuery}
                placeholder={t.searchPlaceholder}
                accessibilityLabel={t.searchA11y}
                onFilter={() => setFilterOpen(true)}
                activeFilters={status ? 1 : 0}
              />
            </View>
            {visible.length === 0 ? (
              <EmptyState
                testID="refer-no-results"
                title={strings.loyalty.noResults}
                action={{ label: strings.loyalty.clearSearch, onPress: () => { setQuery(''); setStatus(null); } }}
              />
            ) : (
              <Card style={styles.list}>
                {visible.map((r, i) => (
                  <RowEnter key={r.id} animate={animateRows && i < MAX_STAGGERED_ROWS} index={i}>
                    <ReferralRow item={r} last={i === visible.length - 1} />
                  </RowEnter>
                ))}
              </Card>
            )}
            {filtered.length > visible.length && (
              <LinkButton testID="refer-more" label={strings.loyalty.showMore} onPress={() => setPages(p => p + 1)} />
            )}
          </View>
        )}
      </Enter>

      {!!points && !!code && (
        <AppText testID="refer-note" variant="body" color="loyalty.text" style={styles.note}>
          {t.note(points)}
        </AppText>
      )}

      <FilterSheet
        testID="refer-filter-sheet"
        visible={filterOpen}
        title={strings.loyalty.filter}
        options={REFERRAL_STATUSES.map(s => ({ key: s, label: t.status[s] }))}
        selected={status ? [status] : []}
        onChange={keys => setStatus((keys[0] as ReferralStatus | undefined) ?? null)}
        onClose={() => setFilterOpen(false)}
      />
      <ComingSoonSheet testID="refer-bell-sheet" visible={bellOpen} onClose={() => setBellOpen(false)} />
    </LightScreen>
  );
}

export default function ReferFriendScreen({ navigation }: HomeStackScreenProps<'ReferFriend'>) {
  return (
    <ScreenMotion>
      <ReferFriendView onBack={() => navigation.goBack()} />
    </ScreenMotion>
  );
}

const makeStyles = (_: Theme) =>
  StyleSheet.create({
    hero: { overflow: 'hidden' },
    heroImage: { width: '100%', height: undefined, aspectRatio: HERO_ASPECT },
    heroBody: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 },
    points: { fontSize: 30, lineHeight: 36 },
    subcopy: { marginTop: 8 },
    codeSection: { marginTop: 24 },
    codeLabel: { marginBottom: 12 },
    codeSkeleton: { marginTop: 12 },
    section: { marginTop: 24 },
    search: { marginTop: 12, marginBottom: 16 },
    list: { paddingHorizontal: 16 },
    note: { marginTop: 32, marginBottom: 8, textAlign: 'center', paddingHorizontal: 8 },
  });
