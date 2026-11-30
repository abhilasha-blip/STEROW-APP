import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { strings } from '@/constants/strings';
import { Providers } from '../../../../../test/render';
import { DASHBOARD_PROMOS } from '../../dashboardPromos';
import { sidePadding } from '../../layout';
import { MotionProvider } from '../../motion';
import PromoCarousel, { promoCardWidth } from '../PromoCarousel';
import { promoIconSize } from '../PromoCard';

const t = strings.dashboard.promos;

const renderCarousel = (promos = DASHBOARD_PROMOS, onOpen = jest.fn()) =>
  render(
    <Providers>
      <MotionProvider focused>
        <PromoCarousel promos={promos} onOpen={onOpen} />
      </MotionProvider>
    </Providers>,
  );

describe('PromoCarousel', () => {
  it('three slides: buttons labelled label + headline, 3-line headline cap, one bar per slide', async () => {
    const onOpen = jest.fn();
    await renderCarousel(DASHBOARD_PROMOS, onOpen);
    const card = screen.getByTestId('promo-advanced-service');
    expect(card.props.accessibilityRole).toBe('button');
    expect(card.props.accessibilityLabel).toBe(t.slideA11y('Advanced Service', '8 checks at ₹2,799, down from ₹3,192'));
    expect(screen.getByText('ADVANCED SERVICE')).toBeTruthy();
    expect(screen.getByTestId('promo-advanced-service-headline').props).toMatchObject({
      numberOfLines: 3,
      ellipsizeMode: 'tail',
      maxFontSizeMultiplier: 1.2,
    });
    for (let i = 0; i < 3; i++) {
      const bar = screen.getByTestId(`promo-bar-${i}`);
      expect(bar.props.accessibilityLabel).toBe(t.barA11y(i + 1, 3));
      expect(StyleSheet.flatten(bar.props.style).height).toBe(44);
    }
    expect(screen.getByTestId('promo-bar-0').props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(card);
    expect(onOpen).toHaveBeenCalledWith(DASHBOARD_PROMOS[0]);
  });

  it('tapping a bar jumps to that slide', async () => {
    await renderCarousel();
    await fireEvent.press(screen.getByTestId('promo-bar-2'));
    expect(screen.getByTestId('promo-bar-2').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('promo-bar-0').props.accessibilityState).toMatchObject({ selected: false });
  });

  it('a single slide: full width, no bars', async () => {
    await renderCarousel([DASHBOARD_PROMOS[1]]);
    expect(screen.getByTestId('promo-refer-earn')).toBeTruthy();
    expect(screen.queryByTestId('promo-bar-0')).toBeNull();
  });

  it('no slides: renders nothing', async () => {
    await renderCarousel([]);
    expect(screen.queryByTestId('promo-carousel')).toBeNull();
  });
});

describe('promo layout', () => {
  // iPhone SE, small Android, iPhone 15, Pixel, Pro Max.
  it.each([375, 360, 393, 412, 430, 340])('%ipt: the next card peeks 24pt; text keeps room beside the icon', w => {
    const side = sidePadding(w);
    expect(promoCardWidth(w, 3)).toBe(w - 2 * side - 24);
    expect(promoCardWidth(w, 1)).toBe(w - 2 * side);
    expect(promoIconSize(w)).toBe(w < 360 ? 52 : 64);
    // Card padding 20 × 2 + gap 16 + icon: the text column keeps at least ~45% of the card.
    expect(promoCardWidth(w, 3) - 40 - 16 - promoIconSize(w)).toBeGreaterThan(promoCardWidth(w, 3) * 0.45);
  });

});
