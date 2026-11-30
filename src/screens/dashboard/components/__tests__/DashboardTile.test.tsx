import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import Car from '@/assets/icons/dashboard/car.svg';
import { colors } from '@/theme/colors';
import { Providers } from '../../../../../test/render';
import DashboardTile from '../DashboardTile';

const base = { icon: Car, title: 'Challans', tint: 'challans' as const, width: 170, index: 5 };

/** The outermost style carrying the tile width (the shadow wrapper). */
const outer = (id: string) => {
  let node = screen.getByTestId(id);
  while (node.parent && StyleSheet.flatten(node.props.style)?.width !== 170) {
    node = node.parent;
  }
  return StyleSheet.flatten(node.props.style);
};

describe('DashboardTile (Spotlight v2)', () => {
  it('fixed width from the grid, min height 96 (grows, never clips), one-line name / count, a11y label', async () => {
    const onPress = jest.fn();
    await render(
      <Providers>
        <DashboardTile {...base} testID="tile" count="99+ Pending" onPress={onPress} />
      </Providers>,
    );
    expect(outer('tile').width).toBe(170);
    const card = screen.getByTestId('tile');
    expect(StyleSheet.flatten(card.props.style)).toMatchObject({ minHeight: 96, borderRadius: 22, padding: 16 });
    expect(StyleSheet.flatten(card.props.style).height).toBeUndefined();
    expect(card.props.accessibilityLabel).toBe('Challans, 99+ Pending');
    for (const text of [within(card).getByText('Challans'), within(card).getByText('99+ Pending')]) {
      expect(text.props).toMatchObject({ numberOfLines: 1, ellipsizeMode: 'tail', maxFontSizeMultiplier: 1.2 });
    }
    await fireEvent.press(card);
    expect(onPress).toHaveBeenCalled();
  });

  it('alert (Challans > 0): red count; otherwise the normal count colour', async () => {
    await render(
      <Providers>
        <>
          <DashboardTile {...base} testID="a" count="3 Pending" alert onPress={jest.fn()} />
          <DashboardTile {...base} testID="b" count="0 Pending" onPress={jest.fn()} />
        </>
      </Providers>,
    );
    expect(within(screen.getByTestId('a')).getByText('3 Pending')).toHaveStyle({ color: colors.spotlight.danger });
    expect(within(screen.getByTestId('b')).getByText('0 Pending')).toHaveStyle({ color: colors.dashboard.count });
  });
});
