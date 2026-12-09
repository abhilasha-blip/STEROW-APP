import React from 'react';
import { StyleSheet, View } from 'react-native';
import AppText from '@/components/AppText';
import BottomSheet from '@/components/BottomSheet';
import PrimaryButton from '@/components/PrimaryButton';
import { strings } from '@/constants/strings';

/** The light "Coming soon" sheet (Redeem Rewards, the header bell). It only informs: no action, no navigation. */
export default function ComingSoonSheet({ visible, body, onClose, testID = 'coming-soon-sheet' }: { visible: boolean; body?: string; onClose: () => void; testID?: string }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={strings.loyalty.comingSoonTitle} testID={testID}>
      <View style={styles.body}>
        <AppText variant="body" color="loyalty.grey" testID={`${testID}-body`}>
          {body ?? strings.loyalty.comingSoonBody}
        </AppText>
        <PrimaryButton testID={`${testID}-ok`} label={strings.loyalty.gotIt} onPress={onClose} showArrow={false} style={styles.button} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingBottom: 16 },
  button: { marginTop: 20 },
});
