import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { __setBookingDetailScenario } from '@/config/bookingDetail';
import { buildBookingDetailFixture } from '@/mocks/bookingDetailMock';
import { Providers } from '../../../../../../test/render';
import { renderDetails, sectionContent, toggleSection } from '../../../../../../test/bookingDetails';
import { resetSeeds } from '../../../../../../test/renderScreen';
import InspectionsSection from '../InspectionsSection';

afterEach(() => {
  __setBookingDetailScenario(null);
  resetSeeds([]);
});

const LABELS = ['Front View', 'Rear View', 'Left Side View', 'Right Side View', 'Interior View', 'Odometer Reading', 'Tyres (Side 1)', 'Tyres (Side 2)'];

describe('E. Inspections', () => {
  it('design 05: "3/8 uploaded", eight labelled tiles, Take Photo on the empty ones and "+ Add More Photo / Video"', async () => {
    await renderDetails('inService', 'inspections');
    const c = sectionContent('inspections');
    expect(c).toHaveTextContent(/^Vehicle Inspection3\/8 uploaded/);
    expect(within(c).getByTestId('inspections-count').props.accessibilityLabel).toBe('3 of 8 photos uploaded');
    expect(c).toHaveTextContent(new RegExp(LABELS.map(l => l.replace(/[()]/g, '\\$&')).join('.*')));
    expect(within(c).getByTestId('inspection-front').props.accessibilityLabel).toBe('Front View, uploaded. Open photo');
    expect(within(c).getAllByText('Take Photo')).toHaveLength(5);
    expect(within(c).queryByText('Awaiting photo')).toBeNull();
    expect(within(c).getByTestId('inspections-add')).toHaveTextContent('Add More Photo / Video');
  });

  it('tapping a photo opens the full-screen viewer on it; swipeable list; close', async () => {
    await renderDetails('inService', 'inspections');
    await fireEvent.press(within(sectionContent('inspections')).getByTestId('inspection-rear'));
    expect(screen.getByTestId('media-viewer')).toBeTruthy();
    expect(screen.getByTestId('media-viewer-counter')).toHaveTextContent('2 / 3');
    expect(screen.getByTestId('media-viewer-list').props.horizontal).toBe(true);
    await fireEvent.press(screen.getByTestId('media-viewer-close'));
    expect(screen.queryByTestId('media-viewer')).toBeNull();
  });

  it('Take Photo and Add More are "Coming soon"; canCapture={false}: "Awaiting photo", no Add More', async () => {
    const inspections = buildBookingDetailFixture('inService', 'b').inspections;
    await render(
      <Providers>
        <InspectionsSection inspections={inspections} />
      </Providers>,
    );
    await fireEvent.press(screen.getByTestId('inspection-odometer-capture'));
    expect(await screen.findByText('Coming soon')).toBeTruthy();
    await render(
      <Providers>
        <InspectionsSection inspections={inspections} canCapture={false} />
      </Providers>,
    );
    expect(screen.getByTestId('inspection-right-awaiting')).toHaveTextContent('Awaiting photo');
    expect(screen.queryByText('Take Photo')).toBeNull();
    expect(screen.queryByTestId('inspections-add')).toBeNull();
  });

  it('no inspections yet (Requested): empty state', async () => {
    await renderDetails('requested');
    await toggleSection('inspections');
    expect(within(sectionContent('inspections')).getByTestId('inspections-empty')).toHaveTextContent('No inspections yet.');
  });
});
