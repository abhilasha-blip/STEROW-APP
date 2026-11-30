import React from 'react';
import { AppState, Text } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import * as Reanimated from 'react-native-reanimated';
import { MotionProvider, useEntrance, useLoop, useMotion } from '../motion';

type Listener = (s: string) => void;

/** Shows the loop's current value and whether motion is running. */
function Probe() {
  const p = useLoop(1000, { rest: 0.5 });
  const { running } = useMotion();
  const enter = useEntrance(0) as unknown as { opacity: number };
  return <Text testID="probe">{`${running ? 'run' : 'stop'} ${p.value} ${enter.opacity}`}</Text>;
}

let listeners: Listener[] = [];
beforeEach(() => {
  listeners = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: Listener) => {
    listeners.push(fn);
    return { remove: () => (listeners = listeners.filter(l => l !== fn)) };
  }) as unknown as typeof AppState.addEventListener);
});

describe('dashboard motion', () => {
  it('loops run only while focused + active; blur / background park them at rest and cancel; return restarts', async () => {
    const cancel = jest.spyOn(Reanimated, 'cancelAnimation');
    const tree = (focused: boolean) => (
      <MotionProvider focused={focused}>
        <Probe />
      </MotionProvider>
    );
    const view = await render(tree(true));
    // Shared values change in effects (no re-render): render again to read them.
    const show = async (focused: boolean) => {
      await view.rerender(tree(focused));
      await view.rerender(tree(focused));
      return screen.getByTestId('probe');
    };
    // Running: the (instant, mocked) repeat has driven the value off its rest of 0.5; entrance done.
    expect(await show(true)).toHaveTextContent('run 1 1');
    expect(await show(false)).toHaveTextContent(/^stop 0\.5 /);
    expect(cancel).toHaveBeenCalled();
    expect(await show(true)).toHaveTextContent(/^run 1 /);

    // Backgrounded → stopped; foreground again → running.
    await act(async () => listeners.forEach(l => l('background')));
    expect(await show(true)).toHaveTextContent(/^stop 0\.5 /);
    await act(async () => listeners.forEach(l => l('active')));
    expect(await show(true)).toHaveTextContent(/^run 1 /);
  });

  it('reduce motion: no loops (static rest state) and entrances shown in place', async () => {
    jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(true);
    await render(
      <MotionProvider focused>
        <Probe />
      </MotionProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('stop 0.5 1');
  });

  it('outside a provider (isolated components): static', async () => {
    await render(<Probe />);
    expect(screen.getByTestId('probe')).toHaveTextContent('stop 0.5 1');
  });
});
