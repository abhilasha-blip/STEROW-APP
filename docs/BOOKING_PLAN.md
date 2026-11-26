# Book a Service against the real backend: plan

Branch `feat/book-service-api` = the documents branch + `feat/book-service-ui` (merged; the existing
Figma UI on mock data). Behaviour source: `docs/api/web-booking-findings.md` (the web capture,
2026-11-26). Look source: the implemented Figma screens. Differences go to `docs/qa/book-service-gaps.md`.

## 1. Layers and files

```
screens (src/screens/bookService/*, src/screens/app/bookings/*)
  → hooks (src/hooks/booking/*)                      TanStack Query + the wizard store
    → services (src/services/bookingService.ts, catalogService.ts, slotService.ts, placesService.ts)
      → clients (getSupabase() for REST/RPC; fetch for Google Places, URL from endpoints.ts)
```

| File | What |
|---|---|
| `src/api/endpoints.ts` | + REST `service_bookings`, `booking_packages`, `booking_logistics`, `booking_status_history`, `menus`; RPC `my_bookable_vehicles`, `vehicle_latest_odometer`, `booking_package_catalog`, `booking_service_catalog`, `booking_centers`, `booking_branch_schedule`, `booking_labels`, `my_booking_roles`, `booking_staff`; `GOOGLE_PLACES` (autocomplete, details) |
| `src/api/schemas/booking.ts` | zod for every response above (+ the inserts' `{id, booking_no}`) |
| `src/constants/bookingEnums.ts` | every backend value: verified ones + UNVERIFIED best guesses, each with `TODO(backend)` |
| `src/services/catalogService.ts` | packages, services, centres (one call each, mapped to app types) |
| `src/services/slotService.ts` | `booking_branch_schedule` + the pure slot generator re-exported |
| `src/services/bookingService.ts` | bookable vehicles, latest odometer, the 3-call submit (resumable), list, detail, labels, history, roles, staff |
| `src/services/placesService.ts` | Google Places Autocomplete + Details (session token), only when `GOOGLE_PLACES_API_KEY` is set |
| `src/services/location.ts` | device location (permission → coords), wraps the geolocation module |
| `src/utils/booking/*.ts` | pure: `slots`, `haversine`, `price`, `odometer`, `status`, `requestBody`, `centres` (search/sort) |
| `src/store/bookingWizardStore.ts` | the wizard state (replaces `booking.store.ts`) |
| `src/hooks/booking/*.ts` | `useBookableVehicles`, `useLatestOdometer`, `useBookingCatalogs`, `useBookingCentres`, `useBranchSlots`, `useSubmitBooking`, `useMyBookings`, `useBookingDetail`, `usePlacesSearch`, `useDeviceLocation`, `useBookingPermissions` |
| screens | Steps 1–4 rewired; Success text; My Bookings list + new `BookingDetailScreen` |
| `src/services/bookingService.ts` mock → removed with `src/constants/bookServiceMock.ts` (zero mock data) |

## 2. Types (app side)

```ts
BookableVehicle { id, vehicleNumber, name /* make model variant */, makeName, fuelType, transmissionType,
                  colour, currentOdometer: number|null, lastServiceDate: string|null }
CatalogPackage  { id, name, description: string|null, price: number, discountedPrice: number|null, serviceNames: string[] }
CatalogService  { id, name, description, price, discountedPrice, categoryId, categoryName }
BookingCentre   { branchId, vendorId, vendorName, branchName, brandNames: string[], multibrand, address, city,
                  state, pinCode, mainBranch, latitude: number|null, longitude: number|null, phone }
BranchSchedule  { hours: { dayOfWeek: number; from: 'HH:MM'; to: 'HH:MM' }[]; holidays: string[] /* YYYY-MM-DD */ }
SlotDay         { date: 'YYYY-MM-DD'; label: 'Mon 30 Nov'; slots: Slot[] }
Slot            { start: 'HH:MM'; end: 'HH:MM'; label: '9:30 AM – 10:30 AM' }
BookingListItem { id, bookingNo, status, statusLabel, vehicleNumber, vehicleLabel, centreName, branchName,
                  slotDate, slotStart, slotEnd, createdAt }
BookingDetail   = BookingListItem + { vendorId, branchAddress, branchPhone?, logisticsMode, paymentPreference,
                  concernText, talkToTechnician, odometer, items: BookingItem[], legs: LogisticsLeg[],
                  history: StatusEvent[], staff: StaffRow[] }
```

## 3. Wizard state (zustand, `src/store/bookingWizardStore.ts`)

```ts
{
  vehicleId: string|null, odometer: string /* as typed */,
  requestType: 'packages' | 'concern' | 'custom',
  packageIds: string[], serviceIds: string[],
  concernText: string, inputMethod: 'text' | 'voice', talkToTechnician: boolean,
  centerId: string|null /* branch_id */,
  slotDate: string|null, slotStart: string|null, slotEnd: string|null,
  logisticsMode: LogisticsMode /* default 'both' */,
  pickup: { text, phone, lat: number|null, lng: number|null, placeId: string|null },
  drop:   { sameAsPickup, confirmLater, text, phone },
  paymentPreference: PaymentPreference /* default 'cod' */,
  // submit progress (resumable; never repeat call 1)
  submission: { bookingId: string|null, bookingNo: string|null, packagesDone: boolean, logisticsDone: boolean },
}
```

Actions per field + `reset()`. `isDirty()` = anything differs from the initial values. Reset on success
and when the flow is left (confirm dialog "Discard this booking?" when dirty, via `beforeRemove`).
Switching request type keeps the other selections but only the active type is submitted.

## 4. Submit (3 calls, as the web)

1. `insert service_bookings` → `{id, booking_no}` (never repeated once a `bookingId` is stored).
2. `insert booking_packages[]` (packages: `item_type 'package'`; custom: `item_type 'service'` + `service_id`
   UNVERIFIED; concern-only: skipped). Retry once; then the "contact support with {booking_no}" state.
3. `insert booking_logistics[]` (pickup and/or drop legs per mode; `self` → no legs). Retry once; same.
Request bodies are built by pure functions (`utils/booking/requestBody.ts`) tested for exact equality with
the web's JSON. Double taps: an in-flight ref + the disabled button.

## 5. Unknowns (each a constant in `bookingEnums.ts`, listed in the gaps doc)

| Unknown | Handling |
|---|---|
| `logistics_mode` other than `both` | `self` / `pickup` / `drop` UNVERIFIED; live test uses `both` only |
| `payment_preference` online | `online` UNVERIFIED; live test uses `cod` |
| `item_type` for custom services / concern | `service` UNVERIFIED; concern sends no row |
| `input_method` | `text` / `voice` UNVERIFIED; not sent (no column on `service_bookings`) |
| `status` values except `requested` | labels mapped by snake_case; unknown → title-cased raw value |
| Booking horizon | `BOOKING_HORIZON_DAYS = 7` |
| `day_of_week` convention | accept 0 or 7 = Sunday, 1 = Monday |
| Timezone | `Asia/Kolkata` (fixed +05:30, no DST) |
| Cancel / reschedule / change drop / re-route | buttons disabled, "Coming soon" |
| Supabase error shapes for booking failures | mapped by PostgREST code (42501, 23xxx), network as today |

## 6. Dependencies

`@react-native-community/geolocation` (My Location, Use my current location), `@react-native-voice/voice`
only if it installs and builds cleanly on RN 0.88 (else Speak hidden). Both need a pod install + a native
rebuild. Google Places: `GOOGLE_PLACES_API_KEY` in `.env.*` (read via react-native-config, optional;
`.env.example` documents it; never committed).

## 7. Tests (msw) and live

Unit (slots, haversine, totals, odometer, status, request bodies), service/hook (submit happy path,
call-2/3 failures with one retry and no duplicate booking, double tap), component (each step's
validation, centre search/sort, empty states). One live booking only after explicit approval.
