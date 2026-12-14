import { screen, within } from '@testing-library/react-native';
import { __setBookingDetailScenario } from '@/config/bookingDetail';
import { strings } from '@/constants/strings';
import { BOOKING_DETAIL_SECTIONS } from '@/types/bookingDetail';
import { resetSeeds } from '../../../../../../test/renderScreen';
import { renderDetails, sectionContent, toggleSection } from '../../../../../../test/bookingDetails';

afterEach(() => {
  __setBookingDetailScenario(null);
  resetSeeds([]);
});

const openSections = () => BOOKING_DETAIL_SECTIONS.filter(k => screen.queryByTestId(`section-${k}-content`));

describe('Booking Details: header + accordion', () => {
  it('centred "Booking Details" title, back arrow, vehicle card with booking no, status chip, placeholder photo and odometer', async () => {
    await renderDetails('inService');
    const root = screen.getByTestId('booking-details');
    expect(within(root).getByRole('header', { name: 'Booking Details' })).toBeTruthy();
    expect(screen.getByTestId('light-screen-back').props.accessibilityLabel).toBe(strings.common.back);
    expect(screen.getByTestId('booking-details-no')).toHaveTextContent('#LD-1028');
    expect(screen.getByTestId('booking-details-status')).toHaveTextContent('In service');
    expect(screen.getByTestId('booking-details-vehicle-name')).toHaveTextContent('Hyundai Creta SX (O)');
    expect(screen.getByTestId('booking-details-registration')).toHaveTextContent('TS09 EV 2345');
    expect(screen.getByTestId('booking-details-odometer')).toHaveTextContent('Odometer: 40,258 km');
    expect(screen.getByLabelText('Vehicle photo')).toBeTruthy();
  });

  it('nine sections in order; Booking Overview open by default', async () => {
    await renderDetails('inService');
    const titles = BOOKING_DETAIL_SECTIONS.map(k => screen.getByTestId(`section-${k}-header`));
    expect(titles.map(h => h.props.accessibilityLabel)).toEqual([
      'Booking Overview, expanded',
      'Service Details, collapsed',
      'Estimations, collapsed',
      'Pickup / Drop, collapsed',
      'Inspections, collapsed',
      'Track Service, collapsed',
      'Service Gallery, collapsed',
      'Invoice, collapsed',
      'Logs, collapsed',
    ]);
    expect(openSections()).toEqual(['overview']);
    expect(screen.getByTestId('section-overview-header').props.accessibilityState).toMatchObject({ expanded: true });
  });

  it('only one section open: opening one closes the other; tapping the open one closes it', async () => {
    await renderDetails('inService');
    await toggleSection('services');
    expect(openSections()).toEqual(['services']);
    expect(screen.getByTestId('section-services-header').props.accessibilityState).toMatchObject({ expanded: true });
    expect(screen.getByTestId('section-overview-header').props.accessibilityState).toMatchObject({ expanded: false });
    await toggleSection('logs');
    expect(openSections()).toEqual(['logs']);
    await toggleSection('logs');
    expect(openSections()).toEqual([]);
    await toggleSection('overview');
    expect(openSections()).toEqual(['overview']);
  });

  it('collapsed Booking Overview shows its slot summary; open, it shows the rows instead', async () => {
    await renderDetails('requested');
    expect(screen.queryByTestId('section-overview-summary')).toBeNull();
    await toggleSection('overview');
    expect(screen.getByTestId('section-overview-summary')).toHaveTextContent(/^Tomorrow, \d{2} \w{3} \d{4} • 2:00 PM – 5:00 PM$/);
  });

  it('the route can open another section first', async () => {
    await renderDetails('inService', 'track');
    expect(openSections()).toEqual(['track']);
  });
});

describe('A. Booking Overview', () => {
  it('slot (relative day + range), centre, driver, technician', async () => {
    await renderDetails('inService');
    const c = sectionContent('overview');
    expect(within(c).getByTestId('overview-slot')).toHaveTextContent(/Service Date & SlotToday, \d{2} \w{3} \d{4}2:00 PM – 5:00 PM/);
    expect(within(c).getByTestId('overview-centre')).toHaveTextContent('Service CenterAutoCare Garage, Gachibowli');
    expect(within(c).getByTestId('overview-driver')).toHaveTextContent('DriverYes – Pickup: Gachibowli');
    expect(within(c).getByTestId('overview-technician')).toHaveTextContent('TechnicianRamesh Kumar');
  });

  it('nothing assigned yet: "Not assigned" for driver and technician', async () => {
    await renderDetails('requested');
    const c = sectionContent('overview');
    expect(within(c).getByTestId('overview-slot')).toHaveTextContent(/Tomorrow, /);
    expect(within(c).getByTestId('overview-driver')).toHaveTextContent('DriverNot assigned');
    expect(within(c).getByTestId('overview-technician')).toHaveTextContent('TechnicianNot assigned');
  });
});
