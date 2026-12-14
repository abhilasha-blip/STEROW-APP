import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { __setBookingDetailScenario } from '@/config/bookingDetail';
import { buildBookingDetailFixture } from '@/mocks/bookingDetailMock';
import { Providers } from '../../../../../../test/render';
import { renderDetails, sectionContent, toggleSection } from '../../../../../../test/bookingDetails';
import { resetSeeds } from '../../../../../../test/renderScreen';
import TrackServiceSection, { TRACK_CHIPS } from '../TrackServiceSection';

afterEach(() => {
  __setBookingDetailScenario(null);
  resetSeeds([]);
});

const NOW = new Date('2026-12-14T10:00:00Z');

describe('F. Track Service', () => {
  it('"Service Items (5)", last updated, one row per service with its chip', async () => {
    await render(
      <Providers>
        <TrackServiceSection track={buildBookingDetailFixture('inService', 'b', NOW).track} now={NOW} />
      </Providers>,
    );
    expect(screen.getByTestId('track')).toHaveTextContent(/^Service Items \(5\)/);
    expect(screen.getByTestId('track-updated')).toHaveTextContent('Last updated: Today, 02:18 PM');
    expect(screen.getByTestId('track-s1')).toHaveTextContent('Engine Oil & Filter ChangeEngine oil (5W-30) + Oil filterCompleted');
    expect(screen.getByTestId('track-s2-status')).toHaveTextContent('Completed');
    expect(screen.getByTestId('track-s3')).toHaveTextContent('Brake ServiceBrake pad check & cleaningIn Progress');
    expect(screen.getByTestId('track-s4-status')).toHaveTextContent('Pending');
    expect(screen.getByTestId('track-s5')).toHaveTextContent('General CheckupFluid levels, battery, lights, etc.Pending');
  });

  it('chip variants: Completed green, In Progress purple, Pending grey', () => {
    expect(TRACK_CHIPS.completed.variant).toBe('success');
    expect(TRACK_CHIPS.in_progress.variant).toBe('info');
    expect(TRACK_CHIPS.pending.variant).toBe('muted');
  });

  it('refresh is a labelled icon button that shows "Coming soon"', async () => {
    await renderDetails('inService', 'track');
    const refresh = within(sectionContent('track')).getByTestId('track-refresh');
    expect(refresh.props.accessibilityLabel).toBe('Refresh service status');
    await fireEvent.press(refresh);
    expect(await screen.findByText('Coming soon')).toBeTruthy();
  });

  it('before service starts: empty state', async () => {
    await renderDetails('estimateSent');
    await toggleSection('track');
    expect(within(sectionContent('track')).getByTestId('track-empty')).toHaveTextContent('No service items yet.');
  });
});
