/**
 * Dashboard tiles: no looping animation (the old shine sweep and alert pulse read as a constant hover).
 * Only the one-time entrance and press feedback remain.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Reanimated from 'react-native-reanimated';
import Car from '@/assets/icons/dashboard/car.svg';
import { Providers } from '../../../../../test/render';
import DashboardTile from '../DashboardTile';

jest.mock('../../motion', () => {
  const actual = jest.requireActual('../../motion');
  return { ...actual, useLoop: jest.fn(actual.useLoop) };
});
const { useLoop } = jest.requireMock('../../motion') as { useLoop: jest.Mock };

it('no repeating animation on any tile (normal, alert, disabled); press feedback still works', async () => {
  const repeat = jest.spyOn(Reanimated, 'withRepeat');
  const onPress = jest.fn();
  await render(
    <Providers>
      <>{[{}, { alert: true }, { disabled: true }].map((extra, i) => (
        <DashboardTile key={i} icon={Car} title="Challans" count="2 Pending" tint="challans" width={170} index={i} testID={`tile-${i}`} onPress={onPress} {...extra} />
      ))}</>
    </Providers>,
  );
  expect(screen.getByTestId('tile-1-alert-dot')).toBeTruthy(); // the alert dot stays, still
  await fireEvent(screen.getByTestId('tile-0'), 'pressIn');
  await fireEvent(screen.getByTestId('tile-0'), 'pressOut');
  await fireEvent.press(screen.getByTestId('tile-0'));
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(useLoop).not.toHaveBeenCalled();
  expect(repeat).not.toHaveBeenCalled();
});
