import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import CheckCircle from '@/assets/icons/loyalty/check-circle.svg';
import Clock from '@/assets/icons/loyalty/clock.svg';
import AppText from '@/components/AppText';
import { strings } from '@/constants/strings';
import { formatPhone } from '@/features/common/format';
import InitialAvatar from '@/features/common/InitialAvatar';
import { CHIP_FONT_SCALE } from '@/features/common/layout';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import type { Referral } from './useReferral';

const t = strings.referFriend;

/** Status chip: icon + label (never colour only). */
export function ReferralStatusChip({ status, testID }: { status: Referral['status']; testID?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const joined = status === 'joined';
  const Icon = joined ? CheckCircle : Clock;
  return (
    <View testID={testID} style={[styles.chip, { backgroundColor: joined ? colors.loyalty.joinedBg : colors.loyalty.invitedBg }]}>
      <Icon width={14} height={14} color={joined ? colors.loyalty.joined : colors.loyalty.invited} />
      <AppText variant="tinyStrong" color={joined ? 'loyalty.joinedText' : 'loyalty.invitedText'} maxFontSizeMultiplier={CHIP_FONT_SCALE} numberOfLines={1}>
        {t.status[status]}
      </AppText>
    </View>
  );
}

function ReferralRow({ item, last }: { item: Referral; last: boolean }) {
  const styles = useThemedStyles(makeStyles);
  const phone = formatPhone(item.phone);
  return (
    <View
      testID={`referral-${item.id}`}
      style={[styles.row, !last && styles.hairline]}
      accessible
      accessibilityLabel={[t.statusA11y(item.name, t.status[item.status]), phone].filter(Boolean).join(', ')}
    >
      <InitialAvatar name={item.name} />
      <View style={styles.text}>
        <AppText variant="cardTitle" color="loyalty.text" numberOfLines={1}>
          {item.name}
        </AppText>
        {!!phone && (
          <AppText variant="cardSubtitle" color="loyalty.grey" numberOfLines={1} style={styles.phone}>
            {phone}
          </AppText>
        )}
      </View>
      <ReferralStatusChip status={item.status} testID={`referral-${item.id}-status`} />
    </View>
  );
}

export default memo(ReferralRow);

const makeStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
    hairline: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.loyalty.hairline },
    text: { flex: 1, minWidth: 0 },
    phone: { marginTop: 2 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      height: 26,
      paddingHorizontal: 10,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.loyalty.chipBorder,
      flexShrink: 0,
    },
  });
