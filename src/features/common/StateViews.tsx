import React from 'react';
import { StyleSheet, View } from 'react-native';
import AppText from '@/components/AppText';
import LinkButton from '@/components/LinkButton';
import { strings } from '@/constants/strings';
import { useThemedStyles, type Theme } from '@/theme';

/** "Couldn't load this page." + Try again. */
export function ErrorRetry({ onRetry, message = strings.loyalty.loadError, testID }: { onRetry: () => void; message?: string; testID?: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View testID={testID} style={styles.box} accessibilityLiveRegion="polite">
      <AppText variant="body" color="loyalty.errorText" style={styles.center}>
        {message}
      </AppText>
      <LinkButton testID={testID ? `${testID}-retry` : undefined} label={strings.loyalty.retry} onPress={onRetry} />
    </View>
  );
}

/** Title + body (+ an optional action, e.g. clear the search). */
export function EmptyState({ title, body, action, testID }: { title: string; body?: string; action?: { label: string; onPress: () => void }; testID?: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View testID={testID} style={styles.box}>
      <AppText variant="sectionTitleSmall" color="loyalty.text" style={styles.center}>
        {title}
      </AppText>
      {!!body && (
        <AppText variant="body" color="loyalty.grey" style={[styles.center, styles.body]}>
          {body}
        </AppText>
      )}
      {action && <LinkButton testID={testID ? `${testID}-action` : undefined} label={action.label} onPress={action.onPress} />}
    </View>
  );
}

const makeStyles = (_: Theme) =>
  StyleSheet.create({
    box: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 16, gap: 4 },
    center: { textAlign: 'center' },
    body: { marginBottom: 4 },
  });
