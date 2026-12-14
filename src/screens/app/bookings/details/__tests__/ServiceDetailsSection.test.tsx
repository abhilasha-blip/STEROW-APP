import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { __setBookingDetailScenario } from '@/config/bookingDetail';
import { Providers } from '../../../../../../test/render';
import { renderDetails, sectionContent, toggleSection } from '../../../../../../test/bookingDetails';
import { resetSeeds } from '../../../../../../test/renderScreen';
import ServiceDetailsSection from '../ServiceDetailsSection';

afterEach(() => {
  __setBookingDetailScenario(null);
  resetSeeds([]);
});

describe('B. Service Details', () => {
  it('Requested: every service with a trash button, and "+ Add Service / Item"; each shows "Coming soon"', async () => {
    await renderDetails('requested');
    await toggleSection('services');
    const c = sectionContent('services');
    expect(c).toHaveTextContent(/Engine Oil & Filter Change.*Air Filter Cleaning \/ Replacement.*AC Filter Cleaning.*Brake Inspection & Cleaning.*General Health Check \(40 point\)/);
    const trash = within(c).getByTestId('service-p1-remove');
    expect(trash.props.accessibilityLabel).toBe('Remove Engine Oil & Filter Change');
    expect(within(c).getAllByLabelText(/^Remove /)).toHaveLength(5);
    await fireEvent.press(trash);
    expect(await screen.findByText('Coming soon')).toBeTruthy();
    expect(within(c).getByTestId('services-add')).toHaveTextContent('Add Service / Item');
  });

  it('after Requested (canEditServices false): the list only, no trash, no add button', async () => {
    await renderDetails('inService');
    await toggleSection('services');
    const c = sectionContent('services');
    expect(c).toHaveTextContent(/Engine Oil & Filter Change/);
    expect(within(c).queryAllByLabelText(/^Remove /)).toHaveLength(0);
    expect(within(c).queryByTestId('services-add')).toBeNull();
  });

  it('empty state', async () => {
    await render(
      <Providers>
        <ServiceDetailsSection services={null} />
      </Providers>,
    );
    expect(screen.getByTestId('services-empty')).toHaveTextContent('No services added yet.');
  });
});
