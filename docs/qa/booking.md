# QA: Book a Service (2026-11-26)

- **Build:** Debug, `feat/book-service-api`, iPhone 18 Pro simulator (iOS 27.2), rebuilt with
  `@react-native-community/geolocation` and `@react-native-voice/voice` (both link and run: Speak shows,
  the speech permission is asked on the first tap only).
- **How:** dev launch states `-qaScenario book-* / my-bookings` (the old `booking-detail` state and screen were removed; see `booking-details-*`) (`src/dev/QaDashboard.tsx`,
  data in `src/dev/QaBooking.ts`, shaped like the web capture). `-qaScroll` scrolls a step,
  `-qaLocation granted|denied` answers "My Location". The headless simulator can't be tapped, so
  interaction is covered by Jest + msw (`bookService.flow.test.tsx`, `myBookings.test.tsx`, …).
- Screens use the backend shapes but sample values (live data needs a typed sign-in on the device).

| # | Screenshot (`docs/qa/booking/`) | Shows |
|---|---|---|
| 01 | `01-step1-vehicle-odometer.png` | Bookable vehicles, "Add another vehicle", odometer + "Previous reading: 1,000 km" |
| 02 | `02-step1-odometer-error.png` | "Enter a whole reading of at least 1,000 km." |
| 03 | `03-step1-no-vehicles.png` | "You have no vehicles yet." |
| 04–05 | `04-step2-packages.png`, `05-step2-packages-summary.png` | Packages (discounted + struck price), included services, booking summary + total |
| 06 | `06-step2-concern.png` | Concern box, Speak, 54/500, summary "Raise your concern" |
| 07 | `07-step2-talk-to-technician.png` | Talk to Technician above the box |
| 08 | `08-step2-custom.png` | Custom services grouped by category ("Interior") |
| 09 | `09-step3-centres-no-location.png` | Centres, Best Match, distance "—" |
| 10 | `10-step3-centres-with-location.png` | My Location on, Nearest, km |
| 11 | `11-step3-location-denied.png` | "Allow location access to see distances." |
| 12 | `12-step4-slots-pickup-drop.png` | Date chips, 1-hour slots (today's past ones dropped) |
| 13–14 | `13-step4-both-addresses.png`, `14-step4-payment.png` | Pickup & Drop, addresses, drop "confirm later", payment |
| 15–18 | `15-step4-self-drop-collect.png`, `16-step4-pickup-only.png`, `17-step4-drop-only.png`, `18-step4-same-as-pickup.png` | Each logistics mode |
| 19 | `19-success.png` | Congratulations with the booking number and centre; the two buttons |
| 20 | `20-my-bookings.png` | My Bookings list with status badges |
| 21 | `21-booking-detail.png` | Detail with the waiting countdown |

Gaps, unverified values and backend asks: `docs/qa/book-service-gaps.md`.
