import React from 'react';
import { render, screen, within } from '@testing-library/react-native';
import { __setBookingDetailScenario } from '@/config/bookingDetail';
import { buildBookingDetailFixture } from '@/mocks/bookingDetailMock';
import { Providers } from '../../../../../../test/render';
import { renderDetails, sectionContent } from '../../../../../../test/bookingDetails';
import { resetSeeds } from '../../../../../../test/renderScreen';
import LogsSection from '../LogsSection';

afterEach(() => {
  __setBookingDetailScenario(null);
  resetSeeds([]);
});

const NOW = new Date('2026-12-14T13:00:00Z');

describe('I. Logs', () => {
  it('newest first, title left, relative time right', async () => {
    const logs = buildBookingDetailFixture('completed', 'b', NOW).logs;
    // Given out of order: still newest first.
    await render(
      <Providers>
        <LogsSection logs={[...logs].reverse()} now={NOW} />
      </Providers>,
    );
    expect(screen.getByTestId('logs')).toHaveTextContent(
      [
        'Invoice PaidToday, 05:18 PM',
        'Invoice GeneratedToday, 05:12 PM',
        'Quality Check CompletedToday, 04:40 PM',
        'Service In ProgressToday, 03:10 PM',
        'Inspection CompletedToday, 02:25 PM',
        'Vehicle ReceivedToday, 01:50 PM',
        'Vehicle Picked UpToday, 01:20 PM',
        'Booking Confirmed13 Dec 2026, 08:12 PM',
      ].join(''),
    );
  });

  it('on the screen (completed): eight events', async () => {
    await renderDetails('completed', 'logs');
    expect(within(sectionContent('logs')).getAllByText(/ PM$/)).toHaveLength(8);
  });

  it('no activity yet: empty state', async () => {
    await renderDetails('requested', 'logs');
    expect(within(sectionContent('logs')).getByTestId('logs-empty')).toHaveTextContent('No activity yet.');
  });
});
