# Book a Service: contact-number lag fix, request types, Talk to Technician

> 2026-11-27 · Branch `feat/book-service-api`. Behaviour source: `~/Downloads/sterow-book-service-report.md`
> (= `docs/api/web-booking-findings.md`). Nothing in this change was submitted to the demo backend; every
> submit below ran against msw (`test/msw/booking.ts`).

## 1. Phone input lag (step 4 "Contact number")

### Where

Only two phone inputs exist. Sign In / Create Account (`MobileEntryScreen`) was already fixed earlier
(uncontrolled `BufferedTextField`, regression test `MobileEntryScreen.renders.test.tsx`, still green). The
lagging one is step 4's **Contact number** (`AddressFields`). It was also the only phone field missing
`textContentType="telephoneNumber"` / `autoComplete="tel"`.

### Root cause (measured, not guessed)

1. `SlotPickupScreen` subscribed to the **whole wizard store** (`const v = useBookingWizardStore()`).
2. The contact number was a **controlled** `TextInput` whose `onChangeText` wrote to that global store on
   **every keystroke** (`setPickup({ phone })`).
3. So each digit re-rendered the entire step: the date and slot chips, 4 mode rows, 2 payment rows, **both**
   address blocks (each with its Places / location hooks and SVG icons), `BookingLayout` →
   `LightScreen`'s `KeyboardAvoidingView` + `ScrollView`, the stepper and the Submit button.
4. With a controlled `value`, React Native pushes JS's text back into the native field after every
   render. When the JS thread is a frame behind, as on the simulator, that overwrites the digit just typed.
   Keystrokes get dropped, which is the "can't type a number" symptom. `BufferedTextField`'s header explains
   the same mechanism for the auth screen.

Not causes (checked): no `console.log` in `src` (the logger is dev-only); no AsyncStorage / MMKV writes;
the wizard store is not persisted; validation (`slotStepErrors`) is cheap; no layout loop in
`KeyboardAvoidingView` / `ScrollView`: the reveal-on-focus only fires on focus.

### Fix

- `ContactPhoneField` (in `AddressFields.tsx`): uncontrolled `BufferedTextField`. The digits stay in the
  native input and a ref. The store gets them **on blur** and when validity changes
  (`shouldCommitPhone`: once, at the 10th digit; and again if a valid number is edited). Validation and
  the error show on blur or at 10 digits, never per keystroke. Props: `keyboardType="phone-pad"`,
  `textContentType="telephoneNumber"`, `autoComplete="tel"`, `maxLength={10}`, plus digit clean-up for the
  phone pad's `+ * #`.
- `SlotPickupScreen`: narrow `useShallow` selectors (the fields it draws, plus derived validity booleans).
  It never subscribes to the typed address or phone text.
- `AddressFields` reads and writes its own leg (`leg="pickup" | "drop"`). It is `memo`'d, as are
  `RadioRow`, `CheckRow` and the textarea (`AddressTextArea`). Stable callbacks replace inline closures.
- Same pattern on step 2: `ConcernPanel` reads and writes the concern itself, and step 2 subscribes only to
  `canContinueService` (a boolean), so typing a concern no longer re-renders the step.

### Evidence (React `<Profiler>` + render counters, `contactPhone.renders.test.tsx`)

Typing `9876543210` one digit at a time into the step 4 contact number (3 runs each, identical counts):

| | Step 4 renders | BookingLayout | AddressFields | TextField | Step 4 commits | Profiler `actualDuration` (sum) |
|---|---|---|---|---|---|---|
| **Before** | 10 | 10 | 20 | 20 | 10 (one per digit) | 37–41 ms |
| **After** | 1 (at the 10th digit: Submit becomes valid) | 1 | 0 | 0 | 2 (`1,0,0,0,0,0,0,0,0,1`) | 4–5 ms |

The first keystroke's commit renders no tracked component and takes 0 ms. It is React rendering only
`BufferedTextField` and bailing out, because its updater returns the same state. Jest times are JS-only.
On the device each avoided commit also skips a native diff of the whole step, and the uncontrolled
input removes the native round-trip that dropped digits.

The test now guards this: digits 1–9 cause no step commit and no address-block render, and the store
holds the number only at 10 digits or on blur.

Release builds: `react-native bundle --dev false --minify` succeeds for **iOS and Android**. The iOS
Release app was built, installed and launched on the iPhone 18 Pro simulator (2026-11-27; `run-ios
--mode Release`, exit 0). The typing check itself (§4) needs a person at the keyboard.

## 2. Request types and Talk to Technician

| | Step 2 panel | Next needs | Sent |
|---|---|---|---|
| Packages | `rpc/booking_package_catalog`, multi-select, discounted price large + list price struck (or the price alone) | ≥ 1 package | `booking_packages`: `item_type "package"` (verified) |
| Raise your concern | "Describe your concern", placeholder "e.g. Brakes squeak, AC not cooling...", 500-char limit, live `n/500`, "Speak" (speech-to-text into the box, en-IN; shown only when the recogniser is linked) | non-empty text (trimmed) | `service_bookings.concern_text` (trimmed); no `booking_packages` call |
| Custom service | `rpc/booking_service_catalog`, grouped by `category_name` (title-cased, "INTERIROR" → "Interior"), multi-select, same price display | ≥ 1 service | `booking_packages`: `item_type = ITEM_TYPE.service` (**UNVERIFIED**, one constant), `service_id`, `package_id: null` |

**Talk to Technician**: step 3, below the centre list, shown only once a chosen centre is visible. Off by
default; tap to select, tap again to deselect. Kept when the centre changes. It works with all three
types and is sent as `service_bookings.talk_to_technician`.

**Booking summary**: steps 2, 3 and 4. Shows the request type; for packages / custom, the items and
**Subtotal**; for a concern, its text; "Talk to Technician: Yes" when chosen; then the web's estimate note.

**Unchanged rules**: odometer ≥ previous reading; centre search is client-side; slots are cut from
`booking_branch_schedule`; submit is `service_bookings` → `booking_packages` → `booking_logistics`.

**Failure after the first insert**: call 2 / 3 is retried once. If it still fails, the app deletes what it
created (`booking_packages` for that booking, then the `service_bookings` row) and shows "We couldn't
complete your booking, so nothing was booked. Please try again." The wizard progress resets, so the next
Submit starts clean. Only a delete that returns the deleted row counts. If the server refuses (an error,
or 0 rows under RLS), the app falls back to the existing resumable state: the booking number plus
"Try again", which sends only the failed calls and never a second booking. This path is behind
`ROLLBACK_INCOMPLETE_BOOKING` (UNVERIFIED, §5).

## 3. Automated coverage (all msw, no live calls)

- `contactPhone.renders.test.tsx`: lag regression (counts + Profiler), commit-at-10 / on-blur, error on blur only, input props.
- `bookService.flow.test.tsx`: concern required + counter + placeholder; summary type + Subtotal (packages, custom);
  Talk to Technician visibility / toggle / summary; custom + technician end to end (bodies); concern end to end (no packages call);
  call-2 failure → rollback toast; call-2 failure + refused delete → partial + resume.
- `bookingService.submit.test.tsx`: rollback order (packages then booking), progress reset, refused delete → resumable, hook outcomes.
- `requestBody.test.ts`: `talk_to_technician` with every type; concern needs text.
- Full suite: **64 suites, 654 tests pass** (was 63 / 641). `tsc`, ESLint and `check:colors` are clean.

## 4. Manual test checklist (iOS simulator, Release build)

Setup: `npx react-native run-ios --simulator "iPhone 18 Pro" --mode Release` (JS debugger is not attached in
Release). Sign in. **Do not tap "Submit booking" against the demo backend**: a real booking needs explicit
approval. Stop at the step 4 summary, or run a Debug build with msw / a mock backend for the submit checks.

### Contact number (Task 1)
- [ ] Step 4, Pickup & Drop: clear the contact number, type 10 digits quickly: every digit appears, no lag, no dropped or reset digits.
- [ ] Same in the Drop block ("Confirm drop address after service" unticked, "Same as pickup" unticked).
- [ ] Keyboard is the phone pad; iOS offers the user's number as AutoFill above the keyboard.
- [ ] An 11th digit is ignored; `+`, `*`, `#` from the pad are ignored.
- [ ] Type 5 digits: no error while typing. Tap elsewhere: "Enter a valid 10-digit mobile number". Complete to 10 digits: the error clears and Submit enables (with slot + address done).
- [ ] Edit a valid number down to 9 digits: Submit disables again.
- [ ] The number is pre-filled with your own on first entry to step 4; it can be changed.
- [ ] Address textarea: fast typing is smooth; Places search / "Use my current location" still fill it.

### Packages
- [ ] Step 2 opens on Packages; summary "Request type: Packages", "Nothing selected yet."; Next disabled.
- [ ] Discounted price large with list price struck (Advanced ₹2,799 / ~~₹3,192~~); Basic shows ₹1,599 only.
- [ ] Select two: summary lists both and Subtotal = sum; Next enables. Deselect both: Next disables.
- [ ] Step 3: no "Talk to Technician" until a centre is chosen; then it shows unselected.
- [ ] Toggle it on: radio filled, summary shows "Talk to Technician: Yes"; tap again: off, line gone.
- [ ] Step 4 summary still shows the packages, Subtotal and (if on) Talk to Technician.

### Raise your concern
- [ ] Choose "Raise your concern": box with "Describe your concern", placeholder "e.g. Brakes squeak, AC not cooling...", counter 0/500.
- [ ] No "Talk to Technician" on this step. Next disabled while empty or spaces only.
- [ ] Type text: counter updates live; summary "Request type: Raise your concern" + the text; Next enables.
- [ ] Paste > 500 characters: stops at 500, counter 500/500.
- [ ] "Speak" (only if the voice module is linked in the build): first tap asks for speech + mic permission; speech fills the box after any typed text; tap again stops.
- [ ] Step 3: Talk to Technician works as for packages; step 4 summary shows concern + technician.

### Custom service
- [ ] Choose "Custom service": services grouped under category headings (e.g. "Essential Services", "Interior").
- [ ] Same price display as packages; multi-select; summary "Request type: Custom service", items, Subtotal.
- [ ] Next disabled with nothing selected. Step 3 Talk to Technician as above.

### Cross-cutting
- [ ] Switching request type keeps the other type's selections but the summary shows only the active one.
- [ ] Odometer below the previous reading still blocks step 1; centre search still filters without network.
- [ ] Back from step 4 to step 3 keeps the centre and Talk to Technician; changing centre clears the slot only.
- [ ] Leaving the flow with choices asks "Discard this booking?".
- [ ] Submit failure paths: verify in Debug with msw (`bookingBackend.failPackages`) or the Jest tests, **not** on the demo backend.

### Android (no regression)
- [ ] `npm run android` (one emulator at a time on this machine): the contact number types normally, with the numeric pad, max 10 digits; the summary and Talk to Technician behave as on iOS.

## 5. Unconfirmed (each flagged in code with `TODO(backend)` / UNVERIFIED)

1. `booking_packages.item_type` for custom services: `ITEM_TYPE.service = 'service'` (only `package` was observed). Also `service_id`, and `package_id: null` on those rows.
2. Voice: where a voice note would be uploaded (no bucket / path observed), and what `input_method` (`text` / `voice`, tracked locally, not sent) is for. The app only does speech-to-text into the box.
3. `talk_to_technician = true` with Packages / Custom service: the web only offers it inside "Raise your concern". What it triggers server-side is unknown.
4. Rollback after a failed call 2 / 3 (`ROLLBACK_INCOMPLETE_BOOKING`): whether RLS allows a customer to `DELETE` their own `service_bookings` / `booking_packages` rows, whether the server-created `booking_status_history` row (or anything else) blocks it by FK, and whether a soft delete (`deleted_at`) is expected instead. Never exercised against the backend. The real fix is an atomic create RPC.
5. Supabase error JSON for failed inserts (none was captured); errors are mapped by PostgREST code.
6. Carried over from the gaps doc: `logistics_mode` other than `both`, `payment_preference` `online`, status values other than `requested`, booking horizon, `day_of_week` for Sunday, capacity / double booking, price trust.
