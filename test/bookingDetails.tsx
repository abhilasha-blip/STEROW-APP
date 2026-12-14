import { fireEvent, screen } from '@testing-library/react-native';
import { __setBookingDetailScenario, type BookingDetailScenario } from '@/config/bookingDetail';
import type { BookingDetailSectionKey } from '@/types/bookingDetail';
import BookingDetailsScreen from '@/screens/app/bookings/BookingDetailsScreen';
import { renderScreen, signInTestUser } from './renderScreen';

/** Booking Details with one fixture scenario (and optionally a section opened first). */
export async function renderDetails(scenario: BookingDetailScenario, section?: BookingDetailSectionKey) {
  signInTestUser();
  __setBookingDetailScenario(scenario);
  await renderScreen(BookingDetailsScreen, { bookingId: 'b-qa', section });
  await screen.findByTestId('booking-details');
}

/** Tap a section's header (open it, or close it when open). */
export const toggleSection = (key: BookingDetailSectionKey) => fireEvent.press(screen.getByTestId(`section-${key}-header`));

/** The open section's body. */
export const sectionContent = (key: BookingDetailSectionKey) => screen.getByTestId(`section-${key}-content`);
