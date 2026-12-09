# Book a Service: gaps, unverified values and backend asks

> 2026-11-26 · Branch `feat/book-service-api`. Behaviour source: `docs/api/web-booking-findings.md` (the
> web capture). Look source: the Figma screens in `design/book-service`. Rule applied: where the two
> differ, the **website's data / behaviour** wins and the **Figma's look** wins.

## (a) Differences between the Figma and the website

| # | Area | Figma | Website (what the app does now) |
|---|---|---|---|
| 1 | Step 2 request types | Two cards (Raise Your Concern, Custom Services); "Service Packages" removed | **Three**: Packages, Raise your concern, Custom service (stacked full-width cards in the Figma card style) |
| 2 | Talk to Technician | A separate radio card at the top of step 2 | On the web it is part of "Raise your concern". **App (2026-11-27, product decision):** a radio on **step 3**, shown once a centre is chosen, off by default, tap again to turn off; sent as `talk_to_technician` with **any** request type and shown in the summary. A concern now always needs text |
| 3 | Voice input | Voice card with mic halos, language picker (English / Hindi / Telugu), example prompts | A "Speak" button only; recognition in en-IN; no language picker, no examples (no backend data for them) |
| 4 | Custom services | Fixed icon list (Headlight, Brake pads, …) with subtitles | Catalogue rows grouped by category, name + price (discounted + struck list price); no icons (the backend has none) |
| 5 | Prices / summary | None in the Figma | Prices on packages and services; "Booking summary" on steps 2–4 with the request type, the items + **Subtotal** (packages / custom), the concern text, "Talk to Technician: Yes" when chosen, and the estimate note |
| 6 | Centre cards | Logo, Authorised / Certified / Multi brand badges, star rating, distance | No logos (none in the backend), "Head office" / "Multi brand", "No ratings yet", distance or "—", brand chips |
| 7 | Centre filters | Filter sheet (distance, rating, type) + chips Best match / Nearest / Top rated | No filter sheet; sort Best Match / Nearest / Name + "My Location" (the web's options) |
| 8 | Slots | 14 date chips, three 2-hour slots | Dates from the centre's schedule (7 days), 1-hour slots cut from its opening hours |
| 9 | Pickup / Drop | Two checkboxes (Pickup, Drop) + saved-address sheet | The web's 4 logistics modes (radio); address = Places search + "Use my current location" + textarea + contact number; no saved addresses (`user_addresses` empty / unused by the web) |
| 10 | Payment | Not in the Figma | "Pay online" / "Cash on delivery" (web) |
| 11 | Success | Two buttons (kept) | Text from the web with the booking number and centre name; button label "Book another service" |
| 12 | My Bookings | No Figma | Built with the theme (styles in one file, `src/screens/app/bookings/bookingsStyles.ts`) |
| 13 | Entry | Dashboard tile disabled without a vehicle | Always opens step 1, which shows the web's empty state ("You have no vehicles yet." + "Add another vehicle") |

## (b) UNVERIFIED values (all in `src/constants/bookingEnums.ts`, each with `TODO(backend)`)

| Value | Verified | Best guess used (not in the live test) |
|---|---|---|
| `logistics_mode` | `both` | `self`, `pickup`, `drop` |
| `payment_preference` | `cod` | `online` |
| `booking_packages.item_type` | `package` | `service` (+ `service_id`, `package_id: null`) for custom services: one constant, `ITEM_TYPE.service` |
| Rollback of an incomplete booking | — | `ROLLBACK_INCOMPLETE_BOOKING = true`: `DELETE booking_packages?booking_id=eq.…` then `DELETE service_bookings?id=eq.…` (with `select=id`); trusted only when the deleted row comes back, else the resumable "Try again". RLS / FK / soft-delete expectations unknown; never exercised live |
| `talk_to_technician` with packages / custom | `false` with packages | `true` sent with any request type when chosen on step 3 (the web only offers it with a concern) |
| `input_method` | — | `text` / `voice` tracked locally; **not sent** (no column on `service_bookings`; the web sent no concern row) |
| `status` | `requested` | the other 14 labels mapped by snake_case; anything else shown title-cased |
| Booking horizon | — | `BOOKING_HORIZON_DAYS = 7` |
| `day_of_week` | 1 = Mon, 2 = Tue | Sunday accepted as 0 or 7 |
| Holidays shape | `[]` only | dates, or rows with `holiday_date` / `date` / `day` |
| `booking_staff` shape | `[]` only | rows with `role` + `name` / `full_name` |
| Countdown | client-side on the web | `ACCEPT_WINDOW_MINUTES = 10` |

## (c) Backend asks (not worked around)

1. **Cancel, reschedule, change drop address, send to another centre:** which table / RPC and payload?
   Is the 10-minute window enforced on the server? (The app shows the buttons disabled, "Coming soon";
   the cancel dialog exists UI-only.)
2. **One RPC to create a booking:** the 3 inserts aren't atomic. The app retries call 2 / 3 once, then
   deletes what it created (`ROLLBACK_INCOMPLETE_BOOKING`) so no orphan is left; if the server doesn't
   confirm the delete it shows the booking number and retries only the failed call. Please confirm a
   customer may delete their own just-created booking (RLS, FK from `booking_status_history`, hard vs
   soft delete), or better, provide an atomic RPC.
   `price` is sent by the client: please validate it on the server.
3. **Capacity / double booking:** rules and error messages per slot / day; the booking horizon; is there
   a one-booking-per-vehicle rule? **Observed in the live test:** the same vehicle could be booked into the
   same centre + slot that BK-71390C91 already holds (Mon 30 Nov 09:30–10:30): no capacity or duplicate
   check exists today.
4. **Exact values** of `status`, `logistics_mode`, `payment_preference`, `booking_packages.item_type`,
   `input_method` (table (b)).
5. **Concern / voice / Talk to Technician:** where a concern and a voice note are stored (bucket?), what
   `input_method` is for, what "Talk to Technician" triggers, and whether `talk_to_technician = true` is
   accepted with packages / custom services (the app now allows it; the web only with a concern).
6. **Location:** centre `latitude` / `longitude` are null (distance shows "—"); should pickup coordinates
   be saved (`booking_logistics` has no column; the app keeps them but sends none)? A public address
   autocomplete endpoint (the web's is a `/_serverFn/`; the app uses Google Places with its own key).
7. **Notifications** on booking events (triggers / push); `my_vehicle_access` returned 3 owner rows for
   1 active vehicle.
8. **Cleanup:** vehicle `TEST0001` and booking `BK-71390C91` (from the web capture), plus the app's live
   test booking **`BK-048183B3`** (2026-11-26, same vehicle / centre / slot; status `requested`).
9. **Status values / `at_center` (2026-12-04).** The app now takes the 15 `service_bookings.status` values
   from `docs/api/ENDPOINTS.md` row 102 (= `openapi.json`), paired with the web's labels
   (`BOOKING_STATUSES` / `BOOKING_STATUS_LABELS` in `src/constants/bookingEnums.ts`). Only `requested` has
   been seen live. The label map used to say `at_service_center`; it now says **`at_center`** ("At service
   center"). Please confirm `at_center` is the value actually stored, and the rest of the list.
   Where the value is used: **reads only**: the status label (`bookingEnums.ts`), the chip colour group
   (`BookingStatusBadge.tsx`), the My Bookings status filter (`status=eq.<value>`), and the dashboard's
   open-bookings count (`dashboard.service.ts`; `at_center` isn't in the closed list, so it counts as
   open: the rule is unchanged). **Writes:** none. The app only ever writes `requested` (on submit), so
   nothing to hold back until this is confirmed.
10. **Web Cancel not observed. Confirm the customer cancel rules and window with the backend.** The
    2026-12-04 web observation opened two bookings, both older than 10 minutes, and saw no Cancel; an
    earlier capture showed a 10-minute free-cancellation window. The app keeps its disabled Cancel, the
    cancel sheet and the 10-minute countdown unchanged until the rules and the call are known
    (`cancel_reason`, `cancelled_at` exist on `service_bookings`).
11. **Second open booking on the same vehicle.** The web shows no warning or block up to "Submit booking";
    what the server does on submit is unknown. The app doesn't block it either. Proposal (not built): a
    non-blocking note on step 1, "This vehicle already has an open booking (BK-…)", once the server rule
    is known.
12. **Booking detail, read-only sections (2026-12-04).** The app reads `booking_estimations` (newest),
    `booking_inspections` and `booking_invoices_payments` as the web does. UNVERIFIED: the shape of
    `booking_estimations.items[]` (the app reads `name` / `service_name` / `title`, `price` / `amount`,
    `status`), and which column feeds each web row (the app shows Services = `parts_amount`, Labour =
    `labour_amount`, Service tax = `taxes`, Spare parts = `spare_parts_amount`, Parts tax =
    `spare_parts_tax`). Also open: why "Change drop address" shows on a Paid booking on the web (the app
    shows it on Requested only), whether a past-slot Requested booking expires, the "Estimate approved →
    Accepted" step, and the service tax that differs between the estimate and the invoice. If RLS blocks
    one of these reads, only that section shows "Couldn't load this section."

## (d) Skipped / changed, and why

| Item | Why |
|---|---|
| Cancel / reschedule / change drop / re-route | Calls unknown (ask 1); disabled "Coming soon"; no guessed PATCH / RPC. Reschedule, "Choose another service center" and "Change drop address" show only on Requested; Cancel as before (ask 10) |
| Estimates, invoices, payments, inspections | Read-only since 2026-12-04 (ask 12): no inspection form, no estimate approve / reject, no View / Download invoice |
| Service gallery, User Feedbacks | Not built: the web's file list wasn't captured; feedback is a write |
| Voice language picker, voice notes upload | No backend for them (ask 5); Speak fills the textarea (en-IN) |
| Reactotron | Not installed in this project; raw submit errors go to the dev-only logger instead |
| Google Places | Works only with `GOOGLE_PLACES_API_KEY` (optional, not committed); without it the search box is hidden and the textarea + current location remain. No key was available, so Places was tested with msw only |
| "Upload RC" in Add vehicle | Hidden while `OCR_ENABLED` is off (the add-vehicle flow has no RC tab today) |
| Centres for another make | Kept, sorted last, with "May not service {make}" (the web doesn't filter) |
| Permissions | `my_permissions` rows are joined to `menus` by path; if menus / permissions can't be read the entries stay visible (the app never locks a user out on a permissions hiccup) |
| Android | Not built (geolocation / voice are autolinked; `android/app/build.gradle` untouched as asked) |

## Live test (2026-11-26, approved, one booking)

`scripts/booking-live.ts book --yes` (bodies built by the app's own builders) → `BK-048183B3`:
201 on `service_bookings`, `booking_packages`, `booking_logistics`; status `requested`; **`customer_id` =
the signed-in user** (closes the earlier "customer_id unverified" item); one `booking_status_history` row
(`null → requested`, "Booking created", `changed_by` = the user); legs created with `status: "pending"`;
`booking_labels` returns it with `branch_address`. Redacted responses: `docs/api/examples/booking.live-book.json`
(precondition check: `booking.live-check.json`). The app's zod schemas parse them
(`src/api/__tests__/bookingSchemas.live.test.ts`). Nothing was cancelled or rescheduled.
