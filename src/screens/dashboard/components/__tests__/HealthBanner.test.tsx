import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { strings } from '@/constants/strings';
import { Providers } from '../../../../../test/render';
import HealthBanner, { ECG_LENGTH, ECG_PATH } from '../HealthBanner';

const t = strings.dashboard.health;

describe('HealthBanner (Spotlight v2)', () => {
  it('no score: same text and a11y label as before, no "Healthy" / percent; whole card presses', async () => {
    const onPress = jest.fn();
    await render(
      <Providers>
        <HealthBanner onPress={onPress} />
      </Providers>,
    );
    const banner = screen.getByTestId('health-banner');
    expect(banner.props.accessibilityLabel).toBe(t.a11yNoScore);
    expect(banner).toHaveTextContent(new RegExp(t.cta));
    expect(screen.queryByText(t.healthy)).toBeNull();
    expect(StyleSheet.flatten(banner.props.style)).toMatchObject({ minHeight: 136, borderRadius: 26 });
    // Graphic in its own column, never wider than 100pt.
    expect(StyleSheet.flatten(screen.getByTestId('health-graphic').props.style).width).toBeLessThanOrEqual(100);
    await fireEvent.press(banner);
    expect(onPress).toHaveBeenCalled();
  });

  it('with a score: percent + "Healthy" beside the ECG', async () => {
    await render(
      <Providers>
        <HealthBanner percent={80} onPress={jest.fn()} />
      </Providers>,
    );
    expect(screen.getByTestId('health-banner').props.accessibilityLabel).toBe(t.a11y(80));
    expect(screen.getByText('80%')).toBeTruthy();
    expect(screen.getByText(t.healthy)).toBeTruthy();
  });

  it('ECG path: one dash of the full length (dash offset animates it)', () => {
    expect(ECG_PATH.startsWith('M0 22')).toBe(true);
    expect(ECG_LENGTH).toBeGreaterThan(100);
  });
});
