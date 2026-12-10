# End-to-end test report: Book a Service, Add Vehicle, Upload Document, Profile %

> 2026-11-30 · branch `fix/phone-input-lag-and-e2e` · iOS simulator iPhone 18 Pro (iOS 27.2, Debug build + Metro)
> **Update 2026-12-01:** approved change "expired documents don't count toward the profile %" (commit
> `feat(profile): ignore expired documents in completion percentage`): §3 B, ISS-09, G-17/G-18, M-B, U-06.
> Network: **mocked (MSW)** for every automated case. **No create / update / delete / upload request was
> sent to the demo backend.** Tokens, phone numbers, signed URLs and personal data are fake or redacted.
> **Update 2026-12-10:** profile % / email bugs, "Service History" → "Services", quick check: §9, ISS-18..22.

## How to read this report

**How verified** (every finding carries one):

| Label | Meaning |
|---|---|
| **verified on simulator** | Seen on the iOS simulator (seeded `-qaScenario` screens, screenshots) |
| **verified by tests only** | Reproduced by an automated Jest test on the real component tree / real code with the network mocked. Not seen on a device. |
| **inferred from code** | Read from the code (file:line given); no test or device run reproduces it. Not presented as confirmed. |

**Result** column: **Pass** = behaviour is correct · **Fail** = a bug (the automated test is green because it
*pins* the current, wrong behaviour; when the bug is fixed the test must be flipped) · **Gap** = works as
coded, but a rule / state / message is missing · **Blocked** = could not run here (device, permission, backend)
· **Not run** = left to the manual checklist.

Test files added (all in the project's Jest + RNTL + MSW style):

| File | IDs |
|---|---|
| `src/screens/auth/__tests__/MobileEntryScreen.fastTyping.test.tsx` (Part 1 commit) | P1-01..04 |
| `src/navigation/__tests__/dlGenericError.test.tsx` | UD-DL-01..03, UD-DL-C1/C2 |
| `src/utils/booking/__tests__/e2eEdges.test.ts` | BS-ODO, BS-CON, BS-CS, BS-SL, BS-PD |
| `src/navigation/__tests__/bookService.e2eEdges.test.tsx` | BS-V, BS-C, BS-SL-07, BS-SUB, BS-NAV |
| `src/navigation/__tests__/addVehicle.e2eEdges.test.tsx` | AV-* |
| `src/utils/__tests__/uploadDocument.e2eEdges.test.ts` | UD-DLN, UD-F, UD-P, UD-SEC |
| `src/navigation/__tests__/uploadDocuments.e2eEdges.test.tsx` | UD-UP-* |
| `src/navigation/__tests__/profileCompletion.e2eEdges.test.tsx` | PP-V, PP-SY, PP-EXP-01..07, 09..19 |
| `src/utils/__tests__/profileCompletion.timezones.test.ts` | PP-EXP-08 (one child Jest process per timezone) |

---

## 1. Summary

### New test cases (this work)

| Area | Run | Pass | Fail (bug) | Gap | Blocked | Not run | Why not run / blocked |
|---|---|---|---|---|---|---|---|
| Part 1 phone input | 4 | 4 | 0 | 0 | 1 | — | P1-05: headless simulator, no tap tool → M-P1 |
| A. Book a Service | 41 | 28 | 5 | 8 | 0 | M-A (8 steps) | real bookings, location, mic, kill/background |
| C. Add Vehicle | 27 | 22 | 3 | 2 | 0 | M-C (5 steps) | cross-user plate, kill during save, Android keyboard |
| D. Upload Document + DL | 31 | 19 | 7 | 5 | 0 | M-D (10 steps) | camera, Photos/Files pickers, permissions, real files, real DL error |
| B. Profile % | 25 | 24 | 0 | 1 | 0 | M-B (7 steps) | multi-account / web edits, device clock on a real phone |
| **Automated total** | **128** | **97** | **15** | **16** | **1** | | all 112 tests are green; "Fail"/"Gap" tests pin the current behaviour |
| Simulator (SIM-01..11) | 10 | 5 | 3 | 2 | 1 | | SIM-11 typing: no tap automation |
| Inferred from code only | 4 | 4 | — | — | — | | X-01, X-05, X-07, PP-RST |
| Cross-cutting manual | — | — | — | — | — | M-X (9 steps) | small screens, Android, VoiceOver/TalkBack, system UI in dark mode, network shaping, memory warning |

### Whole Jest suite (existing + new)

| Run | Suites | Tests | Passed | Failed |
|---|---|---|---|---|
| Full run 1 | 79 | 829 | 827 | 2 (`documentAutofill`, `bookService.flow`) |
| Full run 2 | 79 | 829 | 827 | 2 (`documentAutofill`: "Reading your document…" / `dl-upload-busy` spinners not found in time) |
| Those two suites alone | 2 | 41 | 41 | 0 |
| Full run 3 (after the expiry change, 2026-12-01) | 80 | 845 | 844 | 1 (`FileUploadCard`: 8/8 when run alone; not touched by the change) |

The two failing suites are **pre-existing and unchanged by this work**. They wait for a short-lived "Reading…"
spinner and miss it when the machine is under memory pressure (8 GB Mac, swap nearly full). They are listed
as a test-stability gap (G-16), not as product bugs.

### Issues found: 17 (ISS-01..17)

| Severity | Count | IDs |
|---|---|---|
| Blocker | 0 | — |
| High | 2 | ISS-01 (DL success shown as failure), ISS-02 (duplicate booking on lost response) |
| Medium | 8 | ISS-03, 04, 05, 06, 07, 08, 09 (**fixed 2026-12-01**, approved change), 15 |
| Low | 7 | ISS-10, 11, 12, 13, 14, 16, 17 |

---

## 2. Part 1: phone input lag (recap)

| | |
|---|---|
| Root cause | **Not in the app code** (verified by tests only). Typing 10 digits, in a burst or one at a time, re-renders nothing outside the phone field (screen, SVG background, logo, button, country sheet: 0 renders; the field itself: 0). No per-keystroke validation, store write, network call, analytics or logging. The field is uncontrolled (`BufferedTextField`), fixed twice before (`ac6bf3d`, `2c81d27`). |
| Evidence pointing at the environment (measured, not proven causal) | Host Mac: 7.26 GB of 8 GB swap used, 60,773 page-outs, ~84 MB free RAM; Chrome / Cursor / Figma 0.3–0.8 GB each. App: **Debug** build (`Sterow.debug.dylib`, no embedded bundle) on Metro, ~500 MB RSS. No DevTools frontend attached; no JS log flood (≈640 log lines / 30 min, none from JS). |
| Change (commit `8bba419`) | `autoCorrect={false}` + `spellCheck={false}` on the phone field (hygiene, not the root cause) + `MobileEntryScreen.fastTyping.test.tsx`. |
| Simulator / dev-only | Couldn't type on the simulator (headless, no `idb`/Maestro). Release comparison: **pending your check** (manual checklist M-P1). |

---

## 3. Full test-case table

Steps are abbreviated; the test file holds the exact steps. "Integration" = the real app tree
(`renderApp()`: navigation, React Query, Supabase client) with MSW; "unit" = the real function/store.

### Part 1: phone input

| ID | Feature | Scenario | Steps | Expected | Actual | Result | How verified |
|---|---|---|---|---|---|---|---|
| P1-01 | Phone | 10 digits typed in one burst | Sign In → 10 `changeText` in one act | Exact value; 0 renders outside the field | As expected | Pass | tests only (integration) |
| P1-02 | Phone | Over-length keystrokes | Burst to 12 digits | Capped at 10 by the formatter, field not reset | As expected | Pass | tests only |
| P1-03 | Phone | Fast backspace to empty | 10 digits then 10 deletes | Empty, uncontrolled, 0 screen renders | As expected | Pass | tests only |
| P1-04 | Phone | Keyboard / autofill props | Inspect input | phone-pad, maxLength 10, tel content type, autocorrect + spellcheck off | As expected (after fix) | Pass | tests only |
| P1-05 | Phone | Debug vs Release on the simulator | Type a number in both builds | No lag in Release | Not typed: headless simulator, no tap tool | Blocked | manual M-P1 |

### A. Book a Service

| ID | Feature | Scenario | Steps | Expected | Actual | Result | How verified |
|---|---|---|---|---|---|---|---|
| BS-V-01 | Vehicle | Vehicle list fails | `my_bookable_vehicles` 403 → Retry | Message + Retry; Retry loads | As expected | Pass | tests only (integration) |
| BS-V-02 | Vehicle | Previous-reading call fails | `vehicle_latest_odometer` 400 | Message + a way to retry | Message shown, **no Retry**, Next stuck disabled | Gap | tests only |
| BS-V-03 | Vehicle | Vehicle with no recorded reading | odometer RPC → null | "Previous reading: 0 km" | As expected; **0 accepted** (see BS-ODO-01) | Pass | tests only |
| BS-ODO-01 | Odometer | First reading 0 | validate "0", previous null | A plausibility floor | 0 accepted | Gap | tests only (unit) |
| BS-ODO-02 | Odometer | Equal / one below previous | 1000 vs 1000 / 999 | Equal ok; below → web error text | As expected | Pass | tests only |
| BS-ODO-03 | Odometer | Empty, spaces, "-5", "12.5", "1e3", "abc" | validateOdometer | Refused | Refused | Pass | tests only |
| BS-ODO-04 | Odometer | Pasted "1,200.5" / "-500" | store.setOdometer | Refused or kept as typed | Becomes **12005** / **500** and passes | Fail | tests only |
| BS-ODO-05 | Odometer | Huge value | 999,999,999 | Upper sanity bound | Accepted and sent | Gap | tests only |
| BS-ODO-06 | Odometer | "1,2,0,0" | validate | 1200 | 1200 | Pass | tests only |
| BS-CON-01 | Concern | Empty / only spaces | canContinueService | Next disabled | Disabled | Pass | tests only |
| BS-CON-02 | Concern | 500 / 501 chars | type 500; paste 501 | 500 ok; 501 stored as 500 | As expected | Pass | tests only |
| BS-CON-03 | Concern | Emoji at the 500 boundary | 499 chars + 😀 | Emoji kept whole or dropped whole | **Lone surrogate stored** (broken char) | Fail | tests only |
| BS-CON-04 | Concern | Voice text appended past 500 | 490 typed + speech | Message that text was cut | Silently cut | Gap | tests only |
| BS-CON-05 | Concern | Leading/trailing spaces | "  x  " | Counts as text | As expected | Pass | tests only |
| BS-CS-01 | Custom | Nothing / one selected | canContinueService | Disabled / enabled | As expected | Pass | tests only |
| BS-CS-02 | Custom | Subtotal with discount, discount 0 | totalPrice | discounted ?? price; 0 = free | 1598 as computed | Pass | tests only |
| BS-CS-03 | Custom | Price 0 | formatRupees | "₹0" | "₹0" | Pass | tests only |
| BS-CS-04 | Custom | Rounding | 0.1+0.2; 99.99+0.01; 1234.5 | ₹0.30; ₹100; ₹1,234.50 | As expected | Pass | tests only |
| BS-CS-05 | Custom | Large total | 1 crore | ₹1,00,00,000 | As expected | Pass | tests only |
| BS-CS-06 | Custom | Negative price from backend | formatRupees(-1234) | Guarded | "₹-1,234" | Gap | tests only |
| BS-C-01 | Centre | List fails, then loads slowly | centres 400 → Retry with 300 ms delay | Error + Retry → spinner → list | As expected | Pass | tests only (integration) |
| BS-C-02 | Centre | Special characters / emoji in search | `(` `*` `.*` `%` `'; drop` `\` `[a-` 😀 | No crash, empty state | As expected; "  KONDAPUR  " matches | Pass | tests only |
| BS-SL-01 | Slot | Today past the last slot | now 11:31 IST | Today omitted | Omitted | Pass | tests only (unit) |
| BS-SL-02 | Slot | Slot starting in 1 minute | now 11:29, slot 11:30 | A lead time / cut-off | Offered | Gap | tests only |
| BS-SL-03 | Slot | Closed day, holiday | Sunday no hours; holiday listed | Both skipped | Skipped | Pass | tests only |
| BS-SL-04 | Slot | Midnight IST | 23:59 vs 00:00 | Correct day | Correct | Pass | tests only |
| BS-SL-05 | Slot | Device DST change | US spring-forward instant | IST unaffected | Unaffected | Pass | tests only |
| BS-SL-06 | Slot | Slot already started at submit | rules with a past slot | Refused at submit | **Passes the submit rule**; screen memo recomputes only when the schedule changes | Fail | tests only (rules) + inferred (screen, `useBookingData.ts:54`) |
| BS-SL-07 | Slot | Schedule fails | schedule RPC 400 | Error + Retry; Submit disabled | As expected | Pass | tests only (integration) |
| BS-PD-01 | Pickup | Address < 5 chars / spaces | slotStepErrors | Error | Error | Pass | tests only |
| BS-PD-02 | Pickup | Phone 9 digits / letters / "0000000000" | slotStepErrors | Refuse all three | First two refused; **0000000000 and 1234567890 accepted** | Gap | tests only |
| BS-PD-03 | Pickup | 5,000-char address | canSubmitBooking | A max length | Accepted | Gap | tests only |
| BS-PD-04 | Drop | "Same as pickup" in drop-only mode | slotStepErrors | Needs its own address | As expected | Pass | tests only |
| BS-PD-05 | Drop | "Confirm later" in drop-only mode | no phone | Phone still required | As expected | Pass | tests only |
| BS-SUB-01 | Submit | Offline on call 1 | service_bookings → network error | Network message; stays; nothing else sent | As expected | Pass | tests only (integration) |
| BS-SUB-02 | Submit | 503 on call 1 | PGRST000 body | Readable message, no code | Generic message, no code | Pass | tests only |
| BS-SUB-03 | Submit | Call 1 saved, response lost, Submit again | server commits, client gets network error, retry | One booking | **Two bookings** | Fail | tests only |
| BS-SUB-04 | Submit | Double tap | two presses, 200 ms server | One booking | One | Pass | tests only |
| BS-SUB-05 | Submit | Close → Leave during submit | gate call 1, Close, Leave, release | Close disabled, or an honest prompt | "Your progress will be lost" shown, then the booking completes and **Congratulations replaces the dashboard** | Fail (UX) | tests only |
| BS-SUB-06 | Submit | 403 RLS on call 1 | 42501 | Permission message | As expected | Pass | tests only |
| BS-NAV-01 | Navigation | State reset after Leave | Leave, reopen | Empty wizard | Empty | Pass | tests only |
| (existing) | All steps | 95 existing Book a Service tests (flow, submit, rules, slots, voice, phone typing, tab bar, leave confirm, rollback, partial failure) | `bookService.flow`, `bookingService.submit`, … | — | All pass | Pass | tests only |
| SIM-BS | Steps 1–4, success | Seeded screens | `-qaScenario book-*` | Renders, no red/yellow box | SIM-01/02/03/10 | Pass / Gap | simulator |

### C. Add Vehicle

| ID | Feature | Scenario | Steps | Expected | Actual | Result | How verified |
|---|---|---|---|---|---|---|---|
| AV-PL-01..05 | Plate | Standard, lowercase/spaces/dashes, BH, old Delhi "DL3CAB1234", no series letters | isValidVehicleNumber | Valid | Valid | Pass | tests only (unit) |
| AV-PL-06..09 | Plate | Empty, spaces, too short, wrong order | same | Invalid | Invalid | Pass | tests only |
| AV-PL-10 | Plate | Unknown state code "ZZ99ZZZ9999" | same | Invalid | **Valid** | Gap | tests only |
| AV-PL-11 | Plate | Special characters | "TS@09#EV$1234" | Stripped | Stripped → valid | Pass | tests only |
| AV-PL-12 | Plate | Too long | 14 chars | Cut at 11 | Cut | Pass | tests only |
| AV-PL-13 | Plate | Invalid on blur | "TS09" → blur | Error, Save disabled | As expected | Pass | tests only (integration) |
| AV-MM-01 | Make/model | Change make | MG ZS → Hyundai | Model, variant, fuel, transmission cleared | Model/variant cleared; **fuel + transmission stay** | Fail | tests only |
| AV-MM-02 | Make/model | Model without variants | model "Hector" with no variant | Not offered | Not offered | Pass | tests only |
| AV-MM-03 | Make/model | Catalog fails | makes 400 | Message + retry | Message, **no retry control** | Gap | tests only |
| AV-MM-04 | Make/model | Slow catalog | 300 ms | Loading then options | As expected | Pass | tests only |
| AV-YR-01 | Year | No month, 1899, next year, this year | type / pick | Refuse first three | As expected. **Future month of this year accepted** (inferred, `AddVehicleScreen.tsx:92-93`) | Pass (+ Gap inferred) | tests only + inferred |
| AV-OD-01 | Odometer | Paste "12.5" / "-40" | changeText | Refused or kept | **125 / 40** | Fail | tests only |
| AV-OD-02 | Odometer | 9 digits | changeText | Cap 7 digits | Capped | Pass | tests only |
| AV-SV-01 | Save | Offline | POST user_vehicles network error | Network message; values kept | As expected | Pass | tests only |
| AV-SV-02 | Save | 500 | XX000 | Readable, no code | Generic, no code | Pass | tests only |
| AV-SV-03 | Save | Duplicate (same or other user) | 23505 | "already registered" | As expected (mock; cross-user unverified) | Pass | tests only |
| AV-SV-04 | Save | Two taps 50 ms apart | slow POST | One vehicle | One | Pass | tests only |
| AV-SV-05 | Save | Two taps in one JS tick | two presses back-to-back | One vehicle | **Two POSTs, two vehicles** | Fail | tests only |
| AV-AF-01 | After add | My Vehicles list | save from My Vehicles | New card shown | Shown | Pass | tests only |
| AV-AF-02 | After add | Book a Service opened before | open BS, close, add, reopen | New vehicle listed | Listed | Pass | tests only |
| (existing) | Add vehicle | Onboarding add + RC details + duplicate (documentsStep.api, vehicleDocuments.service) | — | — | All pass | Pass | tests only |
| SIM-AV | Add vehicle | Seeded form | `-qaScenario add-vehicle` | Renders | SIM-04, SIM-09 | Pass / Fail (large text) | simulator |
| AV-BACK | Save | Back during save / app killed during save | — | — | — | Not run | manual M-C3 |

### D. Upload Document (including Driving Licence)

| ID | Feature | Scenario | Steps | Expected | Actual | Result | How verified |
|---|---|---|---|---|---|---|---|
| UD-DL-01 | DL | Save succeeds, step 2 reload fails | 2/3 image + number + dates → Next; DL GET 500 | "Driving licence saved", 3/3 | Next busy ~1 s, **generic toast**, no success toast, then 3/3; **nothing logged** | Fail | tests only (integration) |
| UD-DL-02 | DL | Save succeeds, reloaded row fails the schema | GET returns a timestamp date | Saved toast | Generic toast; this variant **is** logged ("Schema mismatch") | Fail | tests only |
| UD-DL-03 | DL | File URI with a stray "%" | pick "licence-100%.jpg" → Next | Saved or a specific message | URIError → **generic**, no request, nothing logged | Fail | tests only |
| UD-DL-C1 | DL | Upload 500 (control) | storage 500 | "Couldn't upload", logged | As expected | Pass | tests only |
| UD-DL-C2 | DL | Insert 500 (control) | insert 500 | "Couldn't save", logged | As expected | Pass | tests only |
| UD-DLN-01..03 | DL number | 15/16 chars; lowercase+spaces | isValidDlNumber | Valid | Valid | Pass | tests only (unit) |
| UD-DLN-04..07 | DL number | Empty, spaces, 14 chars, digit in state code | same | Invalid | Invalid | Pass | tests only |
| UD-DLN-08 | DL number | Unknown state "ZZ…" | same | Invalid | Valid | Gap | tests only |
| UD-DLN-09 | DL number | Letters in year/serial | "TSABCDEFGHIJKLM" | Invalid | Valid | Gap | tests only |
| UD-DLN-10 | DL number | 17 chars | normalise | Cut at 16 | Cut silently | Pass | tests only |
| UD-F-01 | Files | 0-byte file | validateUpload size 0 | Refused | Accepted | Gap | tests only |
| UD-F-02 | Files | txt, gif, heic, typeless; jpg/png/pdf | validateUpload | Refuse / accept | As expected | Pass | tests only |
| UD-F-03 | Files | Unicode + space name; > 10 MB | validateUpload | Decoded; too_large | As expected | Pass | tests only |
| UD-F-04 | Files (DL) | .heic / .gif / .txt URI on the DL path | localFileFromUri | Refused or real type | **Labelled image/jpeg**, bypasses the DL type check | Fail | tests only |
| UD-F-05 | Files (DL) | Stray "%" | localFileFromUri vs validateUpload | Safe decode | DL path throws; cards safe | Fail (same as UD-DL-03) | tests only |
| UD-P-01 | Picker | Cancel, no asset, permission, camera unavailable, other | toPickResult | Distinct results | As expected | Pass | tests only |
| UD-P-02 | Picker | > 10 MB; size unknown | toPickResult | Refuse; check later | Refused; **unknown size unchecked** | Gap | tests only |
| UD-SEC-01 | Security | Signed URL / phone in a log call | redact() | JWT and digits masked | Masked | Pass | tests only |
| UD-SEC-02 | Security | Non-JWT signature in a URL | redact() | Masked | Not masked (pattern-based) | Gap | tests only |
| UD-UP-01 | Upload | Offline during file upload | storage network error | "No internet" | **Generic** message | Fail | tests only (integration) |
| UD-UP-02 | Upload | 401 session expired | storage 401 | "Session expired" | As expected | Pass | tests only |
| UD-UP-03 | Upload | 403 storage policy | storage 403 RLS | "Not allowed" | As expected | Pass | tests only |
| UD-UP-04 | Upload | Insert 500, retry | insert 500 → retry | File removed; one row after retry | As expected | Pass | tests only |
| UD-UP-05 | Upload | Two taps 50 ms apart | slow upload | One upload | One | Pass | tests only |
| UD-UP-06 | Upload | Back during upload | gate upload, Back, release | Upload completes, user stays | As expected | Pass | tests only |
| UD-UP-07 | Upload | Two taps in one JS tick | back-to-back presses | One upload | **Two uploads, two RC rows** | Fail | tests only |
| (existing) | Documents | 105 existing tests: locks, viewer (zoom, re-sign, retry, PDF notice), autofill, DL 42P10 / 23505 / 42501, retry without re-upload | — | — | All pass | Pass | tests only |
| SIM-UD | Documents | Locked / expired / DL screens | `-qaScenario upload-documents-*`, `dl-expired`, `step2-dl-filled` | Renders | SIM-05 | Pass | simulator |
| UD-CAM | Upload | Camera, library, PDF picker, permissions, HEIC from camera roll, huge real photo | — | — | — | Not run | manual M-D1..D6 |

### B. Your profile is pending (percentage)

**How it is computed** (`src/utils/profileCompletion.ts`, documented in the file header; inputs in
`src/hooks/api/useDashboard.ts`). **Changed 2026-12-01 (approved): expired documents no longer count.**

| Item | Done when | Weight |
|---|---|---|
| fullName | `user_details.full_name` (or the signed-in name) non-blank after trim | 1/6 |
| email | `user_details.email` non-blank | 1/6 |
| photo | `user_details.avatar_url` (the storage path) non-blank | 1/6 |
| mobile | always (verified by OTP) | 1/6 |
| drivingLicence | DL row has a number **and** a document path **and `valid_upto` is not before today** | 1/6 |
| vehicleDocument | at least one active vehicle has ≥ 1 RC / insurance / PUC / FASTag row **that is not expired** (RC `valid_upto`, insurance `end_date`, PUC `validity_expiry_date`; FASTag has no expiry column) | 1/6 |

**Expiry rule:**
- **Expired** means the expiry date is before today in the user's **local** time. It uses the same `getDocumentStatus` rule (`utils/documentStatus.ts`) as the "Expired" pill on My Documents. A document expiring today still counts until local midnight.
- **No expiry** (FASTag, or no date entered) counts.
- An **unparseable or impossible** date (e.g. `2020-02-30`) counts, as it did before, and logs one warning per value. The warning has no date in it.
- A timestamp is read as its calendar date.

**When it is computed:**
- At read time, from the cached rows plus `new Date()`. The percentage is never stored.
- It uses **device time**, because the app has no server clock, and the user can change the device clock (G-18).
- A new `useLocalDay` hook re-renders the dashboard, My Profile and the drawer at local midnight while the app is open, when the app comes back to the foreground (AppState `active`), and when a screen gains focus.

**What uses it, and what doesn't:**
- It only changes the percentage, the pending bar and the "Complete" target.
- Onboarding routing reads its own DL-row / vehicle-count query (`onboardingProgress.service.ts`), and booking access reads permissions (`useBookingAccess`). Neither reads this value, so **access to features is unchanged** (PP-EXP-15).

**Other rules:**
- `percent = Math.round(done / 6 × 100)` → only **17, 33, 50, 67, 83, 100** are possible. **0 % is impossible by design** (mobile always counts). The weights and rounding are unchanged.
- The banner is hidden while loading and at 100 %.
- "Complete Now" opens the onboarding step of the first missing **or expired** item, in the order profile → licence → documents:
  - an expired licence → 2/3, which already shows the expired licence above an empty form;
  - a vehicle whose documents have **all** expired → 3/3 with **that vehicle selected**, where the existing "expired" hint and Upload / Add Manually are shown.
  - No new screens or copy.
- Roles/permissions don't affect it.

| ID | Feature | Scenario | Steps | Expected | Actual | Result | How verified |
|---|---|---|---|---|---|---|---|
| PP-V-01 | Values | All 32 combinations | getProfileCompletion | Integers in {17…100}, never < 17 or > 100 | As expected | Pass | tests only (unit) |
| PP-V-02 | Values | Fill order | two orders | Same result | Same | Pass | tests only |
| PP-SY-01 | Sync | Upload a document on My Documents | 83% → upload RC → back | Banner gone | Gone | Pass | tests only (integration) |
| PP-SY-02 | Sync | Save fails | storage 500 → back | Stays 83% | 83% | Pass | tests only |
| PP-SY-03 | Sync | Refetch offline | reads fail on focus | Last value kept | 83% kept | Pass | tests only |
| PP-SY-04 | Sync | Item cleared elsewhere | photo removed → focus | Banner back at 83% | As expected | Pass | tests only |
| PP-EXP-01 | Expiry | DL valid / expiring today / expired yesterday | unit, fixed "today" | 100 / 100 / 83 (→ 2/3) | As expected | Pass | tests only (unit) |
| PP-EXP-02 | Expiry | No expiry (DL without date, FASTag) | null / undefined / "" | Counts | Counts, no warning | Pass | tests only (unit) |
| PP-EXP-03 | Expiry | Unparseable / impossible date | "not-a-date", "15/06/2020", "2020-02-30", "2020-13-01" | Counts as before + a warning | Counts; exactly one warning per value, no date logged | Pass | tests only (unit) |
| PP-EXP-04 | Expiry | Timestamp expiry | "…T23:59:59Z" | Read as its calendar date | As expected | Pass | tests only (unit) |
| PP-EXP-05 | Expiry | Each vehicle document expired alone | only document expired; with a valid one; with FASTag | 83% / 100% / 100% | As expected | Pass | tests only (unit) |
| PP-EXP-06 | Expiry | All expired | DL + all vehicle documents | 67%, Complete → 2/3 | As expected | Pass | tests only (unit) |
| PP-EXP-07 | Expiry | Mix across vehicles | v-1 expired + v-2 today; v-1 none + v-2 expired | 100%; 83% → v-2 | As expected | Pass | tests only (unit) |
| PP-EXP-08 | Expiry | Timezones + DST | Asia/Kolkata, New York (23 h and 25 h days), Auckland (DST end), UTC−12; a child Jest per zone, zone offset asserted | Flips exactly at local midnight | As expected; a wrong-zone run fails (checked) | Pass | tests only (unit, real TZ) |
| PP-EXP-09 | Values | Bounds | 2,000 random mixes incl. expired / garbage dates | Integer in {17…100} | As expected | Pass | tests only (unit) |
| PP-EXP-10 | Data | Expiry column per table | service read | RC valid_upto, insurance end_date, PUC validity_expiry_date, FASTag none | As expected | Pass | tests only |
| PP-EXP-11 | Complete | Expired DL | 83% bar → Complete | 2/3 with the expired licence above an empty form | As expected | Pass | tests only (integration) |
| PP-EXP-12 | Complete | Second vehicle's only document expired | 83% bar → Complete | 3/3 with **that** vehicle, existing "expired" hint + Upload | As expected | Pass | tests only (integration) |
| PP-EXP-13 | Expiry | DL + document expiring today | launch | 100%, no bar | As expected | Pass | tests only (integration) |
| PP-EXP-14 | Renewal | Replace the expired RC on My Documents | 83% → upload → back | Bar gone, no manual refresh | As expected | Pass | tests only (integration) |
| PP-EXP-15 | Gating | Everything expired | launch | Dashboard (no onboarding redirect), Book Service tile shown, start route Dashboard; 67% | As expected | Pass | tests only (integration) |
| PP-EXP-16 | Elsewhere | Expired documents in counts / list | Documents tile; My Documents | Not changed (by request) | Tile "2 Available" includes 2 expired; list shows them with the Expired pill | Gap (G-17) | tests only (integration) |
| PP-EXP-17 | Clock | App open across midnight, reads failing (stale cache) | 23:59 → +62 s | Bar appears at 83% | As expected | Pass | tests only (fake timers) |
| PP-EXP-18 | Clock | Back from background on a later day | AppState "active" | Re-checked at once | As expected | Pass | tests only (fake timers) |
| PP-EXP-19 | Clock | Date changes while on another screen | back to the dashboard | Re-checked on focus | As expected (the dashboard re-rendered on focus before this change too) | Pass | tests only (fake timers) |
| (existing) | Banner | 0/17/67/83/100, ring + a11y label, Complete Now → 1/3, 2/3, 3/3, refocus refresh (dashboard.test, profileCompletion.test) | — | — | All pass | Pass | tests only |
| PP-RST | Sync | App restart, logout/login, stale cache | — | Fresh values | Cache is cleared on sign-out (`auth.store.ts:86`); in-memory only | Pass (inferred) | inferred from code |
| SIM-PP | Banner | 17 / 83 / complete / My Profile | `-qaScenario dashboard-completion-*` | Correct % and ring | SIM-06 | Pass | simulator |

### Cross-cutting

| ID | Scenario | Expected | Actual | Result | How verified |
|---|---|---|---|---|---|
| X-01 | Landscape | Doesn't break | Portrait-only on iOS (`Info.plist`) and Android (`AndroidManifest.xml:22`) | Pass (N/A) | inferred from code |
| X-02 | Dark mode | Consistent | App content unchanged in dark (SIM-07); **no `UIUserInterfaceStyle` lock**, so pickers / alerts / keyboard follow the device (not captured) | Pass (app) / Not run (system UI) | simulator + manual M-X3 |
| X-03 | Large text | Readable | `AppText` caps at 1.3× (fine); **input text clipped at the largest sizes** (ISS-15) | Fail | simulator |
| X-04 | Raw error codes | Never shown | None shown in any failure test above (BS-SUB-02, AV-SV-02, UD-UP-02) | Pass | tests only |
| X-05 | Console noise | No stray logs | No `console.*` outside the redacting dev logger | Pass | inferred from code |
| X-06 | Double taps | One request | OK at ≥ 50 ms; **same-tick duplicates** on Add Vehicle and Upload Documents | Fail | tests only |
| X-07 | Android back in Book a Service | Leave confirm | `beforeRemove` listener covers hardware back (`BookServiceNavigator.tsx:35`) | Pass (inferred) | inferred from code |
| X-08 | iOS + Android, small screens, VoiceOver/TalkBack, background/foreground, low-memory kill, slow network on device, session expiry mid-flow | — | — | Not run | manual M-X |

### 3.1 Simulator runs

iPhone 18 Pro simulator (iOS 27.2), Debug build on Metro, launched with
`xcrun simctl launch booted com.sterow.app -qaScenario <name>` (seeded data, **no backend calls**), screenshot
after 12 s (25 s for the retake). 23 screenshots, kept outside the repo (they show fake seeded data only).
Appearance and text size were reset to light / default afterwards.

| ID | Scenario(s) | Expected | Actual | Result | How verified |
|---|---|---|---|---|---|
| SIM-01 | `book-step1`, `book-step2-concern`, `book-step2-custom`, `book-step3`, `book-step4-both`, `book-success` | Each step renders; no red/yellow box | Rendered; no LogBox; long vehicle name truncated with "…"; date chips scroll horizontally | Pass | simulator |
| SIM-02 | `book-step1-error` (odometer 900 < previous 1,000) | Inline error | **No inline error visible**: Next is disabled with no reason until the field blurs (`ChooseVehicleScreen.tsx:50` `showError`) | Gap (UX) | simulator |
| SIM-03 | `book-step1` | Vehicle images match the vehicle | Hyundai card shows the same MG photo (placeholder image) | Gap (cosmetic) | simulator |
| SIM-04 | `add-vehicle` | Form renders | Rendered; Save disabled until valid | Pass | simulator |
| SIM-05 | `upload-documents-locked`, `upload-documents-expired`, `dl-expired`, `step2-dl-filled` | Lock / expired states | Rendered; DL hint shows "JPEG or PNG, up to 10 MB" (ISS-14 copy) | Pass | simulator |
| SIM-06 | `dashboard-completion-17`, `-83`, `dashboard-complete`, `my-profile` | 17% / 83% banners, none at 100% | "Your profile is pending · 17% complete" + Complete; 83% shown; complete has no banner | Pass | simulator |
| SIM-07 | dark appearance: `dashboard-completion-83`, `step2-dl-filled`, `book-step4-both` | Consistent look | App content identical in dark (no dark theme); status bar turns white. Pickers / alerts not captured → manual M-X3 | Pass (app content) | simulator |
| SIM-08 | Status bar in light appearance on the dark headers (`step2-dl-filled`, `dashboard-completion-17`) | Light status bar text | **Dark** time / icons on dark purple (low contrast). The dashboard sets `light-content` on focus (`DashboardScreen.tsx:67`), so this may be a QA-launch artefact; onboarding screens set no style and inherit the last one (`LightScreen.tsx:46` sets dark) | Fail (needs real-flow check, M-X9) | simulator (QA launch) + inferred |
| SIM-09 | Largest accessibility text: `add-vehicle` (retake) | Text fits the fields | **Values and placeholders are pushed below and clipped by every 56 pt field**; "Save vehicle" touches the button edge. First attempt was blank only because the app hadn't finished loading (retake with 25 s rendered) | Fail | simulator |
| SIM-10 | Largest accessibility text: `book-step4-both` | Readable | Readable (AppText capped at 1.3×), but stepper labels **"Service CentrePickup & Date" run together** | Fail (Low) | simulator |
| SIM-11 | Typing in any field | — | Not possible: headless simulator, no tap automation | Blocked | — |

---

## 4. Issues

Severity scale: **Blocker** (unusable / data loss) · **High** (wrong outcome on a common path) · **Medium**
(wrong outcome on a plausible path, or misleading UI) · **Low** (edge case / polish).

### ISS-01 · Driving Licence: a successful save is reported as "Something went wrong", and the success toast never appears
- **Severity:** High · **Type:** bug · **Blocks release:** no (data is saved), but fix before release
- **How verified:** mechanism **verified by tests only** (UD-DL-01/02). The real backend error behind your
  report is **unverified**: waiting for your DevTools output (§7, U-01).
- **Repro:** sign in → onboarding 2/3 → enter a DL number, pick an image (and dates) → **Next**, with the
  licence reload failing (any non-schema error: HTTP 4xx/5xx, network, timeout).
- **Expected:** "Driving licence saved" → 3/3.
- **Actual:** upload + insert succeed. Next stays busy ~1 s (the reload, `retry: 1`), then **"Something went
  wrong. Please try again."**, then 3/3. No success toast is visible. Nothing is logged.
- **Root cause:**
  - `src/hooks/api/useDrivingLicenceStep.ts:70`: `onSuccess` returns `invalidateProfileCompletion()`, so
    the mutation waits for the refetches.
  - `src/hooks/api/queryKeys.ts:42`: `drivingLicenceStep(uid)` is one of the refetched keys. Step 2 is still
    mounted under 3/3, so its query refetches.
  - **`src/navigation/OnboardingStack.tsx:95-101`** (`useLoadFailedToast`, toast at **line 99**), fed by
    `:192` (`loadFailed={saved.isError}`) and called at `:214`: it shows `strings.errors.generic` and never
    receives or logs the error.
- **Suggested fix** (your brief): the refresh after a save must not raise step 2's load-error toast. Show
  the load toast only for the initial load, e.g. `isError && !data`, or only before the first successful
  load. Log the real error (message, status, code) through `logger` in the query's error path. Show
  "Driving licence saved". Check whether step 2's own query needs invalidating at all while 3/3 is showing:
  it could be dropped from the post-save invalidation, or refetched only on focus. Don't make the
  mutation wait on the refetch (fire-and-forget the invalidation).

### ISS-02 · Book a Service: a lost response on the first insert lets the user create a second booking
- **Severity:** High · **Type:** bug (data integrity) · **Blocks release:** recommended yes, unless the backend already de-duplicates
- **How verified:** verified by tests only (BS-SUB-03).
- **Repro:** step 4 → Submit. `service_bookings` is committed on the server, but the app gets a network
  error or timeout. The user sees "No internet connection", taps Submit again.
- **Expected:** one booking. **Actual:** two bookings (two `service_bookings` rows).
- **Root cause:** `src/services/bookingService.ts:73-77` inserts without an idempotency key. The resumable
  `submission.bookingId` (`useSubmitBooking.ts:49-50`) is only set from the response, so a lost response
  restarts at call 1.
- **Suggested fix:** send a client-generated booking id or idempotency key with call 1, backed by a unique
  constraint or an RPC that returns the existing row. Or, after a network error on call 1, look up a
  booking created in the last N minutes for the same vehicle + slot before retrying. Needs the backend
  (§7, U-03).

### ISS-03 · Same-tick double tap creates duplicates on Add Vehicle and Upload Documents
- **Severity:** Medium · **Type:** bug · **Blocks release:** no
- **How verified:**
  - **Verified by tests only:** AV-SV-05 (two POSTs, two vehicles) and UD-UP-07 (two uploads, two RC rows).
  - **Verified by tests only:** taps ≥ 50 ms apart are safe (AV-SV-04, UD-UP-05).
  - **Inferred from code:** the DL step (`OnboardingStack.tsx:152, :223`) and the 3/3 documents step use
    the same pattern.
- **Repro:** fill a valid form, tap Save twice within one JS tick (very fast double tap, or a busy JS thread).
- **Root cause:** the guards read render-time `isPending` (`AddVehicleScreen.tsx:105`;
  `UploadDocumentsScreen.tsx:40, :87-99`). React Query publishes `isPending` on the next tick.
  `useSubmitBooking` already solves this with an in-flight ref (`useSubmitBooking.ts:30-38`).
- **Suggested fix:** add the same in-flight `useRef` guard to these saves.

### ISS-04 · Driving Licence: a file name with a stray "%" fails with the generic message and no log
- **Severity:** Medium · **Type:** bug · **Blocks release:** no
- **How verified:** verified by tests only (UD-DL-03, UD-F-05).
- **Repro:** 2/3 → pick a file whose URI contains `%` not followed by two hex digits
  (e.g. `licence-100%.jpg`) → Next.
- **Expected:** upload, or a specific message. **Actual:** "Something went wrong", no request, nothing logged.
- **Root cause:** **`src/hooks/api/useProfileStep.ts:23`**, a raw `decodeURIComponent`. It throws `URIError`
  inside `mutationFn` (`useDrivingLicenceStep.ts:69`), before `saveDrivingLicenceStep`'s try/catch and its
  logging, so it falls through to `errorMessages.ts:191`. The vehicle-document path already uses a safe
  decode (`uploadFile.ts:86-92`).
- **Suggested fix:** use the safe decode in `localFileFromUri`. Keep the picker's `fileName` / `type`
  (see ISS-11).

### ISS-05 · Offline during a file upload shows "Something went wrong" instead of "No internet connection"
- **Severity:** Medium · **Type:** bug (message) · **Blocks release:** no
- **How verified:** verified by tests only (UD-UP-01). The storage-js behaviour was read in
  `node_modules/@supabase/storage-js/dist/index.cjs:120-123, :332`.
- **Repro:** My Documents → Upload documents → add an RC photo → go offline → Save.
- **Root cause:** storage-js wraps the failed fetch in `StorageUnknownError` (no status), and
  **`src/api/services/storage.service.ts:24`** defaults the status to 500 (`Number(e.statusCode) || 500`),
  so the error is classified as "server". Affects every storage upload: vehicle documents, avatar, and the
  DL (which then shows "couldn't upload").
- **Suggested fix:** when the storage error has no status and its `originalError` is a fetch `TypeError`,
  map it to `kind: 'network'`.

### ISS-06 · Odometer: a pasted decimal or negative value is silently changed (12.5 → 125, -40 → 40)
- **Severity:** Medium · **Type:** bug (data quality) · **Blocks release:** no
- **How verified:** verified by tests only (BS-ODO-04, AV-OD-01). How likely it is on a real keyboard is
  inferred: iOS number-pad has no "." or "-", so it needs a paste. Some Android keyboards show them.
- **Root cause:** `src/store/bookingWizardStore.ts:93` (`replace(/[^\d]/g, '')`) and the Add Vehicle
  odometer `onChangeText` (`digitsOnly`, `AddVehicleScreen.tsx` odometer field). Stripping happens before
  validation, so the validator never sees the "." or "-".
- **Suggested fix:** reject (keep unchanged) any input containing `.` or `-`, or truncate at the decimal
  point, and show the existing "whole reading" error.

### ISS-07 · Book a Service: Close during submit says "progress will be lost", but the booking still completes
- **Severity:** Medium · **Type:** UX · **Blocks release:** no
- **How verified:** verified by tests only (BS-SUB-05).
- **Repro:** step 4 → Submit → while it spins, tap X → Leave.
- **Actual:** dashboard, then when the request returns, Congratulations replaces it (`SlotPickupScreen.tsx:148-153`).
- **Root cause:** Close / back stay enabled while `submitting`. The `beforeRemove` confirm
  (`BookServiceNavigator.tsx:35-46`) only skips once `submission.bookingId` exists.
- **Suggested fix:** while submitting, disable Close / back (or block `beforeRemove` silently). Alternatively
  say "Your booking is being submitted" instead of "progress will be lost".

### ISS-08 · Book a Service: no lead time, and a slot that has started can still be submitted
- **Severity:** Medium · **Type:** bug / gap · **Blocks release:** no (backend should also reject)
- **How verified:** verified by tests only for the rules (BS-SL-02, BS-SL-06). That the screen keeps
  stale slots is **inferred from code** (`useBookingData.ts:54`: days are memoised on the schedule only;
  `rules.ts:39-43` has no time check).
- **Repro:** at 11:29 IST pick the 11:30 slot, wait, Submit at 11:45.
- **Suggested fix:** recompute the slot days when the screen gains focus and just before submit, refuse a
  started slot with a message, and agree a minimum lead time with the backend (§7, U-04).

### ISS-09 · "Your profile is pending" counts expired documents as complete: **FIXED 2026-12-01**
- **Severity:** Medium · **Type:** gap (product rule) · **Blocks release:** no
- **Status:** fixed by the approved change (`feat(profile): ignore expired documents in completion percentage`).
  Expired DL / vehicle documents no longer count; "Complete" opens the expired item's existing replace screen.
- **How verified:** verified by tests only (PP-EXP-01..19). Not yet seen on the simulator or a device (M-B 5–7).
- **Was:** `profileCompletion.ts` checked only that a document existed, not its expiry.

### ISS-10 · Add Vehicle: changing make keeps the previous variant's fuel and transmission
- **Severity:** Low · **Type:** bug · **How verified:** verified by tests only (AV-MM-01) · **Blocks release:** no
- **Root cause:** `AddVehicleScreen.tsx:189-193` resets model and variant, not `fuel` / `transmission`.
  A later variant without fuel/transmission keeps the stale values.
- **Suggested fix:** reset `fuel` and `transmission` with the make (and model).

### ISS-11 · Driving Licence: the picked file's type and name are dropped; unknown extensions are uploaded as image/jpeg
- **Severity:** Low · **Type:** bug · **How verified:** verified by tests only (UD-F-04) · **Blocks release:** no
- **Root cause:** the form stores only the URI (`DrivingLicenceScreen.tsx:218`). `localFileFromUri`
  (`useProfileStep.ts:22-25`) guesses the type from the extension and falls back to `image/jpeg`, which
  also bypasses the `DL_MIME_TYPES` check (`drivingLicense.service.ts:54`).
- **Suggested fix:** store `{ uri, type, name, size }` for the DL like the document cards, and validate with
  `validateUpload` (type + size).

### ISS-12 · Concern text: the 500 cut can split an emoji; voice text past 500 is cut silently
- **Severity:** Low · **Type:** bug · **How verified:** verified by tests only (BS-CON-03/04) · **Blocks release:** no
- **Root cause:** `bookingWizardStore.ts:97` `text.slice(0, 500)` (UTF-16 units).
- **Suggested fix:** cut on code-point boundaries (`Array.from(text).slice(…)` or check for a trailing
  high surrogate), and show "Some of what you said didn't fit" when voice text is truncated.

### ISS-13 · Missing retry controls: Book a Service "previous reading" and Add Vehicle catalog
- **Severity:** Low · **Type:** gap / UX · **How verified:** verified by tests only (BS-V-02, AV-MM-03) · **Blocks release:** no
- **Root cause:** `ChooseVehicleScreen.tsx:140-141` shows the error text only; `AddVehicleScreen.tsx:186-187`
  shows `catalogFailed` on the field with no refetch. Next / Save stay disabled with no way forward except
  leaving.
- **Suggested fix:** a "Retry" link calling `refetch()`, as the vehicle list and centre list already have.

### ISS-14 · Driving Licence copy contradicts itself about PDF
- **Severity:** Low · **Type:** UX copy · **How verified:** inferred from code · **Blocks release:** no
- `strings.ts:534` hint "JPEG or PNG, up to 10 MB"; `strings.ts:555` / `:780` error "Upload a photo or PDF
  of your licence". The DL sheet offers no PDF option (`DrivingLicenceScreen.tsx:212-224`, no `includeDocument`),
  although the bucket accepts PDF (`drivingLicense.service.ts:12`).
- **Suggested fix:** decide whether PDF is allowed; align the copy and the picker.

### ISS-15 · Largest text sizes clip the text inside every input field
- **Severity:** Medium (accessibility) · **Type:** bug · **Blocks release:** no
- **How verified:** **verified on simulator** (SIM-09, `add-vehicle` at accessibility-XXXL).
- **Repro:** Settings → Accessibility → Display & Text Size → Larger Text → maximum → open Add Vehicle (any form).
- **Expected:** typed text and placeholders readable. **Actual:** they sit below the field's bottom edge and are clipped.
- **Root cause:** `TextInput` in `src/components/TextField.tsx:116-140` has no `maxFontSizeMultiplier`
  (only `AppText` caps at 1.3×, `AppText.tsx:16`), while the field height is fixed (`theme/spacing.ts:19`
  `inputHeight: 56`, `:35` `inputHeightLight: 48`). The same likely applies to `SelectField` (inferred).
- **Suggested fix:** pass `maxFontSizeMultiplier={1.3}` to the `TextInput` (and SelectField's value text),
  matching AppText; or let the field grow (`minHeight` instead of `height`).

### ISS-16 · Status bar / stepper polish
- **Severity:** Low · **Type:** UX · **Blocks release:** no
- **Status bar** (SIM-08): dark status-bar text over the dark purple headers in QA launches. **Verified on
  simulator for QA launches only**; whether users see it in the real flow is unverified (manual M-X9).
  Onboarding screens set no bar style and inherit the previous screen's (`LightScreen.tsx:46` sets dark):
  **inferred from code**. Fix: set `light-content` on focus in `OnboardingLayout` / the auth screens.
- **Stepper labels** (SIM-10): "Service Centre" and "Pickup & Date" touch at large text. **Verified on
  simulator.** Fix: `numberOfLines={2}` + `textAlign: 'center'` with a fixed column width, or a smaller cap.
- **Step 1 odometer error hidden until blur** (SIM-02): **verified on simulator.** Fix: show the error
  once the user has typed as many digits as the previous reading.

### ISS-17 · Phone input lag (Part 1): environment, not app code
- **Severity:** Low (as an app issue) · **Type:** performance · **How verified:** app side verified by tests
  only; host measurements taken on this machine; Release comparison pending (M-P1) · **Blocks release:** no
- See §2. If Release on the simulator is also slow while the host is swapping, check on a real device
  before changing code.

---

## 5. Gaps

### Missing validation
| # | Where | Gap | Ref | How verified |
|---|---|---|---|---|
| G-01 | Book a Service step 1 | No plausibility floor for a first reading (0 accepted) and no upper bound (999,999,999 km) | `odometer.ts:11-18` | tests only (BS-ODO-01/05) |
| G-02 | Step 4 contact numbers | Any 10 digits accepted ("0000000000", "1234567890"); Indian mobiles start 6–9 | `rules.ts:6` | tests only (BS-PD-02) |
| G-03 | Step 4 address | No maximum length | `rules.ts:46, :60` | tests only (BS-PD-03) |
| G-04 | Add Vehicle plate | State code not checked ("ZZ…" valid) | `onboarding.ts:28` | tests only (AV-PL-10) |
| G-05 | Add Vehicle year | Future month of the current year accepted | `AddVehicleScreen.tsx:92-93` | inferred from code |
| G-06 | DL number | State code not checked; letters accepted in the year/serial part | `validation.ts:98-100` | tests only (UD-DLN-08/09) |
| G-07 | Files | 0-byte files accepted; a picked photo with unknown size is never size-checked | `uploadFile.ts:60`, `imagePicker.ts:60` | tests only (UD-F-01, UD-P-02) |
| G-08 | Prices | Negative price from the backend displayed as "₹-1,234" | `price.ts:9-13` | tests only (BS-CS-06) |
| G-09 | Slots | No lead time / cut-off before a slot | `slots.ts:46` | tests only (BS-SL-02) |

### Missing states / messages
| # | Where | Gap | How verified |
|---|---|---|---|
| G-10 | Book a Service step 1 | No Retry when the previous reading fails (ISS-13) | tests only |
| G-11 | Add Vehicle | No Retry when the catalog fails (ISS-13) | tests only |
| G-12 | Concern | No message when voice text is cut at 500 (ISS-12) | tests only |
| G-13 | Book a Service | No "slot no longer available" message at submit (ISS-08) | inferred from code |
| G-14 | Uploads | No progress indicator beyond the button spinner (no %); no cancel | inferred from code (`FileUploadCard`, `PrimaryButton loading`) |
| G-15 | Session expiry mid-flow | Book a Service / uploads show "Your session has expired" as a toast only; the redirect relies on Supabase `onAuthStateChange` → sign-out (`auth.store.ts`) | inferred from code |
| G-16 | Tests | `documentAutofill.test.tsx` (and once `bookService.flow.test.tsx`, once `FileUploadCard.test.tsx`) fail under memory pressure: they wait for a short-lived spinner. **All three fixed 2026-12-10, no retries and no longer timeouts:** `documentAutofill` (ISS-25, OCR reply held until the spinner is seen), `FileUploadCard` (ISS-26, the 400 ms sheet-dismiss fallback inside each pick), `bookService.flow` (ISS-27, the 300 ms Places debounce inside a wait). None failed on demand here; each had a measured fixed-delay race | tests only (3 full runs) |
| G-17 | Dashboard / My Documents | Expired documents still count as "Available": the Documents tile counts every vdocs row + the DL with a HEAD count (`dashboard.service.ts`, `fetchDashboardCounts`), so an expired DL + expired insurance show "2 Available". My Documents lists them with the "Expired" pill, which is labelled correctly. **Left unchanged on purpose** (not part of the approved change) | tests only (PP-EXP-16) |
| G-18 | Profile % | "Today" is the **device** clock; the app has no server time. Moving the device date back makes an expired document count again, and moving it forward makes a valid one look expired. Only the percentage and the bar are affected, never access | inferred from code (`useLocalDay.ts`, `profileCompletion.ts`) |

### Undocumented rules (now written down in this report)
- Profile %: six equal items, mobile always done, values 17–100 only; since 2026-12-01 expired documents don't
  count (local date, expiring today still counts, no / unparseable expiry counts) (§3 B).
- A document "counts" for 3/3 and the profile when it has a file (RC) or its required details
  (`documents.schema.ts:46-51`: insurance policyNo + insurer, PUC certificateNo, FASTag fastagId).
- Book a Service slots: IST, 7-day horizon, 1-hour slots, started slots hidden only when the schedule loads.

### Missing tests (before this work)
Odometer paste, emoji/voice boundary, lost-response duplicate, Close during submit, same-tick double taps,
offline storage uploads, DL reload-after-save, DL `%` URIs, expired documents in the profile %, catalog and
previous-reading failures. **All now covered by the files listed at the top.** Still missing: real-device
camera / permissions / share sheet, Android, small screens, background/kill/restore (manual checklist).

---

## 6. Manual checklist

Run on a **Release** build unless a step says Debug. Use a test account and fake data; don't paste real
documents into bug reports.

**M-P1 · Phone input (Part 1)**
1. Quit Chrome / Figma to free RAM. `npx react-native run-ios --mode Release`.
2. Sign In → tap the mobile field → type 10 digits quickly, then backspace them all.
3. Repeat with Simulator → I/O → Keyboard → "Connect Hardware Keyboard" on and off.
4. Repeat in Debug with Metro. Note in which build/setting the lag appears.

**M-A · Book a Service**
1. Each request type (Raise your concern / Custom service) × each mode (Pickup & Drop, Pickup only,
   Drop only, Self) × Talk to Technician on/off → Submit → note the booking number on Congratulations.
   *(Creates bookings: needs your approval on the demo backend. Otherwise use a staging backend.)*
2. Concern → Speak → deny the microphone → message + typing still works. Allow → say nothing → "try again".
3. Step 4 → "Use my current location": allow / deny / turn Location Services off / airplane mode (timeout).
4. Paste a long address (2,000+ chars) → the layout doesn't break.
5. Submit → immediately press the Home button (background) → return: the result is shown once.
6. Submit → kill the app from the switcher during the spinner → reopen → check My Bookings for a duplicate
   or half-made booking (needs the backend).
7. Android: hardware Back on each step → step 1 asks "Leave booking?"; tab bar hidden throughout.
8. Swipe-back on steps 2–4 goes back one step; on step 1 it's disabled.

**M-C · Add Vehicle**
1. Add a valid vehicle → it appears on the dashboard ("N Available"), My Vehicles, Book a Service step 1.
2. Add the same plate again → "already registered".
3. Same plate from a second test account → note the message (cross-user rule unverified).
4. Save → kill the app during the spinner → reopen → check My Vehicles for a missing or duplicate vehicle.
5. Android keyboard: try typing "." and "-" in Odometer → see ISS-06.

**M-D · Upload Document / Driving Licence**
1. DL: camera photo → Next; library photo → Next; (PDF isn't offered: ISS-14).
2. Deny camera permission → the message + Settings; deny Photos → the message; "Limited photos" (iOS) → only
   the chosen photos appear.
3. Cancel the picker halfway → nothing changes.
4. Library: a HEIC photo, a GIF, a screenshot PNG, a 12 MP photo, a > 10 MB photo → note each result.
5. Files app: a PDF > 10 MB, a 0-byte PDF, a corrupt PDF → note each result (G-07).
6. Upload → airplane mode mid-upload → message → turn network back on → Save again → one document only.
7. Upload → press Back during the spinner → My Documents shows the new document after a pull-to-refresh.
8. Viewer: open a document → pinch-zoom → leave it open > 5 min → it re-signs; airplane mode → error + Try again.
9. Expired document → Upload / Add Manually shown; active → read-only.
10. Reproduce the DL "Something went wrong" (Debug) and run the DevTools one-liner (U-01).

**M-B · Profile %**
1. New account: 17% → add photo 33% → email 50% → DL 67% → vehicle + document 83/100% (any order).
2. At 100% → the banner is gone; remove the photo on My Profile → back to 83%.
3. Pull to refresh on the dashboard after changing data on the web → the % updates.
4. Log out → log in as another test user → no stale %.
5. Expired: a test account whose DL `valid_upto` is yesterday → 83% bar → Complete → 2/3 shows the expired
   licence above an empty form → upload a renewed licence → back on the dashboard the bar is gone.
6. Midnight: a document expiring today, app open on the dashboard → set the device clock to 23:59 → wait past
   midnight → the bar appears without touching the app. Repeat with the app in the background → bring it back.
7. Timezone: change the device timezone to one where it is already tomorrow → bring the app back → re-checked.

**M-X · Cross-cutting**
1. iPhone SE (3rd gen) simulator and a 360×640 Android emulator (one at a time on this Mac): every screen
   above → no clipped buttons; the footer button stays above the keyboard.
2. Settings → Accessibility → Larger Text → the largest size → every form field (see X-03).
3. Dark mode on → date pickers, alerts, action sheets, keyboard are readable over the light app (X-02).
4. VoiceOver / TalkBack: each step's controls have names; radio cards announce selected state.
5. Network Link Conditioner "3G" / "100% loss": loading and error states appear, no endless spinner.
6. Leave the app in the background 30 min (token expiry) → resume mid-flow → save → session handling.
7. Xcode → Debug → Simulate Memory Warning on each step → the app restores or restarts cleanly.
8. Share Access share sheet (if used) opens and cancels cleanly.
9. Sign in normally (no QA scenario) → dashboard and onboarding 2/3 in light appearance → the status-bar
   text is white on the purple headers (SIM-08).

---

## 7. Unverified items and questions for the backend

| # | Item | What's needed |
|---|---|---|
| U-01 | **The real error behind the DL "Something went wrong"** on the demo backend (ISS-01 mechanism is proven with mocks; the backend's actual reload failure isn't) | Your redacted DevTools one-liner output. If not available: stays a backend question. |
| U-02 | Phone lag in a Release build | Your M-P1 run |
| U-03 | Does the backend de-duplicate bookings, or accept an idempotency key / client id? Slot capacity rules (existing ask in `docs/qa/book-service-gaps.md` (c)3) | Backend answer; a real-backend check would **create bookings**: needs your approval |
| U-04 | Minimum lead time before a slot; does the server reject started slots? | Backend answer |
| U-05 | Are several rows per document type per vehicle allowed (ISS-03 created two RC rows in the mock)? Is there a unique constraint? | Backend answer |
| U-06 | ~~Should expired DL / documents count toward the profile % (ISS-09)?~~ **Decided 2026-12-01: they don't**; implemented | — |
| U-07 | Same plate by another user: is `vehicle_number` unique globally (23505) or per owner? | Backend answer (mock only here) |
| U-08 | Storage policy / 401 exact messages on the real bucket (mocked from storage-js shapes) | Backend answer |
| U-09 | A DL preview is a 1-hour signed URL kept in form state; if the reload after 59 min produces a new URL, `toDrivingLicenceStepSave` (`useDrivingLicenceStep.ts:26`) would treat the old https URL as a new local file | inferred from code only: worth one test against the real expiry |
| U-10 | Does `useLoadFailedToast` (Step 1) have the same post-save problem as ISS-01 (profile save → `profileStep` refetch fails)? | inferred from code: same shape (`OnboardingStack.tsx:138`) |

**Real-backend checks I'd consider essential, not run (need your approval):** U-03 (one booking with a
dropped connection, on staging if possible), U-05 (two RC rows for one vehicle), U-07 (same plate, two accounts).

---

**Open question for the backend team (2026-12-10, ISS-18):** Does a trigger or rule overwrite
`user_details.email`, and how should a phone-signup user's contact email be stored? (The app keeps its
read-back check and specific error messages either way; the read-only SQL to answer it is in §9.2.)


## 8. Proposed fixes, in priority order (not applied)

1. **ISS-01:** don't show step 2's load toast after a save; log query errors; show "Driving licence saved";
   don't await the refetch; reconsider invalidating step 2's own query (`OnboardingStack.tsx:95-101, :214`;
   `useDrivingLicenceStep.ts:70`). Check Step 1 for the same (U-10).
2. **ISS-02:** idempotent booking creation (client id / RPC) with the backend.
3. **ISS-03:** in-flight ref guard on Add Vehicle, Upload Documents, DL step and 3/3 saves.
4. **ISS-05:** map storage fetch failures to `network`.
5. **ISS-04 + ISS-11:** safe decode and keep the picked file's type/name/size on the DL path; validate with `validateUpload`.
6. **ISS-06:** stop silently rewriting pasted odometer values.
7. **ISS-07:** lock Close/back while submitting.
8. **ISS-08:** re-check the slot at submit; agree a lead time.
9. **ISS-13:** Retry links for the previous reading and the vehicle catalog.
10. ~~**ISS-09:** product decision on expired documents in the profile %.~~ Done (2026-12-01). Follow-up if
    wanted: G-17 (exclude expired documents from the "Available" count).
11. **ISS-10, ISS-12, ISS-14** and the gaps G-01..G-09 (validation polish).
12. **ISS-15:** cap input font scaling or let fields grow. **ISS-16:** status bar on dark headers, stepper labels.

---

## 9. 2026-12-10: profile % and email bugs, Services rename, quick check

> Branch `fix/profile-services-rename` (from `feat/loyalty-dealers-screens`) · iPhone 18 Pro simulator, iOS 27.2,
> Debug build rebuilt from this branch + Metro · seeded `-qaScenario` launches (no backend calls) · Jest + RNTL +
> MSW on the real app tree. **Nothing was sent to the demo backend except one OTP request for the fixed test
> login, which the backend refused** (`400 "Static test OTP is disabled or expired. Use your password."`), so
> no live read was possible either.

### 9.1 Results

| Flow | Result | How verified | Issues found |
|---|---|---|---|
| Login | Pass (entry screen) | simulator: plain launch → Sign In, +91 prefix, Send OTP, Sign up link · tests: auth suites (OTP request/verify, errors) | Live sign-in not run: test OTP disabled (ISS-21) |
| Phone entry (lag fix) | Pass | tests: `MobileEntryScreen.fastTyping` (P1-01..04) green | Typing feel needs a hand on the keyboard (M-9.1) |
| Signup | Pass (tests) | tests: signup OTP body, already-registered / cooldown errors | Not run live: would create an account |
| Documents upload | Pass | simulator: `upload-documents-locked` · tests: `uploadDocuments.e2eEdges`, `lightScreens` (Upload → Save) | Pickers / camera: manual (M-D) |
| Add Vehicle | Pass | simulator: `add-vehicle` form · tests: `addVehicle.e2eEdges` 27/27 | Known flaky timeout under full-suite load (27/27 alone) |
| Book a Service | Pass | simulator: `book-step1`, `booking-detail` · tests: `bookService.flow`, `bookService.e2eEdges` | Real submit not run: would create a booking |
| Services (My Bookings) | Pass | simulator: `services-tab` (list, search, status filter, tab selected), dashboard tile "Services · 3 Records" · tests: `myBookings` (tab → list → same detail → back), `dashboard` | ISS-20 (title / drawer naming), ISS-22 (permission) |
| My Documents | Pass | simulator: `my-documents` (Active / Expiring soon pills) · tests: `lightScreens` | — |
| "Your profile is pending" % | **Fail → fixed on the client** | simulator: `profile-email-missing` (83%) vs `dashboard-complete` / `profile-email-saved-screen` (100%) · tests: `profileEmail.persistence` | ISS-18 (cause on the backend still to confirm) |
| Services label: dashboard, drawer, tab | Pass (drawer renamed 2026-12-10) | simulator: dashboard + tab bar · tests: `dashboard` (tile == tab label, a11y labels, no "Service History" anywhere) | Drawer has no "Service History" row (ISS-20) |

Jest, full suite after the changes: 88 suites, 940 tests, 939 passed. The one failure was a timeout in
`addVehicle.e2eEdges`, which passes 27/27 when run alone (the known flaky test, unrelated to this change).
After the 2026-12-10 naming / no-access change: 941 tests, 939 passed. The 2 failures were
`documentAutofill` (known, G-16) and `ServiceDealersScreen` "loading skeleton; error with retry". That one also
failed once when run alone, then passed 3 runs in a row, so it's a new intermittent test, unrelated to this change.
**Root cause and fix (ISS-23):** see §9.2.

### 9.2 New issues

#### ISS-18 · A profile save showed "Saved" even when the backend didn't keep the email (High) · client part FIXED

- **Symptom:** fill Email on My Profile → "Saved" → back → Profile shows Email "Add" and the % stays at 83% (5/6).
- **Evidence (tests only):** `src/navigation/__tests__/profileEmail.persistence.test.tsx`, real app tree. With a
  backend that keeps the PATCH, the whole client path works (save → leave → return shows the email, dashboard
  banner 83% → gone, My Profile 83% → 100%). With a backend that answers 200 + the row but keeps the old
  (`…@phone.local`) email, the app showed "Saved" and the email was gone on return: the failing assertion was
  the email row check after returning. The cause was `updateProfile` (`src/api/services/profile.service.ts`):
  it requested only `select=id` and treated any matched row as success.
- **Fix:** the PATCH now returns `full_name,email,avatar_url` and throws `EMAIL_NOT_SAVED` / `PROFILE_NOT_SAVED`
  when a written value didn't stick, and `NOT_UPDATED` on 0 rows (RLS). Each has its own message; the sheet stays
  open for a retry.
- **Still open (backend):** whether demo actually rewrites `user_details.email`. The web treats it as the auth
  email (read-only, `docs/api/web-profile-dl-findings.md:14`), and the only live check on record wrote the
  *same* value (`docs/qa/phase1-api.md:38`). Run the read-only SQL below. **Not applied, and no auth rule changed.**

```sql
-- 1. Triggers that could rewrite user_details.email (on user_details or on auth.users)
select event_object_schema, event_object_table, trigger_name, action_timing, event_manipulation, action_statement
from information_schema.triggers
where event_object_table in ('user_details', 'users');

-- 2. Functions that write user_details.email
select n.nspname, p.proname
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where p.prokind = 'f' and pg_get_functiondef(p.oid) ilike '%user_details%' and pg_get_functiondef(p.oid) ilike '%email%';

-- 3. Who may update the column, and the row policies
select grantee, privilege_type from information_schema.column_privileges
where table_schema = 'public' and table_name = 'user_details' and column_name = 'email';
select policyname, cmd, qual, with_check from pg_policies where tablename = 'user_details';

-- 4. One account (replace the uid): the stored value vs the auth email
select d.email as profile_email, u.email as auth_email, d.updated_at
from public.user_details d join auth.users u on u.id = d.id
where d.id = '<uid>';
```

If (1)/(2) show a sync from `auth.users.email`, the fix belongs there. For example, copy the auth email only
while `user_details.email` is null or a `…@phone.local` placeholder, and never over a real address the user
entered. The SQL depends on the function found.

#### ISS-19 · The installed simulator build crashed at launch: `RNCClipboard` not found (Medium) · environment

The binary predated `@react-native-clipboard/clipboard` (Refer a Friend). Every launch, `-qaScenario` included,
showed "TurboModuleRegistry.getEnforcing(...): 'RNCClipboard' could not be found". Rebuilt from this branch
(Pods already had it; no `pod install`). Anyone testing on a device needs a native rebuild, not just Metro.

#### ISS-20 · "Services" naming is only partly consistent (Low) · FIXED 2026-12-10

The dashboard tile, no-vehicle task row and bottom tab say "Services". But the screen they open is titled
"My Bookings" (also inside the Services tab, which shows a back arrow that returns Home). The drawer has
"My Services" (opens Book a Service) and "My Bookings" (this list), and no "Service History" row.
**Decision and fix:** one name. The list is titled "Services" wherever it opens (dashboard tile, drawer row,
Services tab); drawer "My Bookings" → "Services", "My Services" → "Book a Service". Routes unchanged.
Booking detail: "Booking" while the booking loads (or if it can't be loaded), then "Booking <number>". It had
fallen back to the list title, so it briefly read "Services" (test: `myBookings.test.tsx`, "Booking detail title").

#### ISS-21 · Demo backend: the fixed test OTP is disabled (Medium) · blocks live checks

`POST /auth/otp/request` for the test number → `400 "Static test OTP is disabled or expired. Use your password."`
No live read is possible (profile %, email), and `scripts/live-*.ts` / `smoke-auth` can't run.

#### ISS-22 · The Services tab is always shown, even without booking view permission (Low) · FIXED 2026-12-10

The tile, task row and drawer row hide when `my_permissions` denies My Bookings view (`canViewBookings`). The
tab bar was kept unchanged as asked, so the tab still opens the list, and the backend's RLS decides what it returns.
**Fix:** the tab stays; without that permission it shows "You don't have permission to do this." (the app's
existing text, `strings.errors.notAllowed`), titled "Services", with no list, no request and no buttons.

#### ISS-23 · Service Dealers test "loading skeleton; error with retry" failed under CPU load (Low, test) · FIXED

- **Reproduced:** 1 failure in 8 runs of the file with 4 CPU-bound processes in parallel: `Unable to find an
  element with testID: dealers-loading` at `ServiceDealersScreen.test.tsx:139`. Idle: 10/10 passed.
- **Cause (test, not app):** the mocked `catalogService.centres` rejected immediately, so the loading state lasted
  one React Query notify tick (`setTimeout(0)`, `notifyManager` default scheduler). Under load that timer fired
  inside `await renderScreen(...)`, the error was already on screen, and the synchronous skeleton assertion
  missed it. Checked and ruled out: the banner auto-advance (`AutoCarousel` cancels its animation on cleanup), the
  "Loading more" footer (client paging over seeded data, no timers), and the count-up / rating animations (not
  asserted in this test).
- **Fix:** the first read stays pending until the skeleton has been asserted, then rejects inside `act`.
  No retries and no longer timeouts. **Result: 10/10 runs of the file passed under the same CPU load.**

#### ISS-24 · Add Vehicle tests AV-MM-01 / AV-MM-02 timed out under CPU load (Low, test) · FIXED

- **Reproduced:** under 4 CPU-bound processes, the file failed in 1 of 5 runs (and 1 of 6, 1 of 2 targeted runs):
  "Exceeded timeout of 5000 ms" with no step named, because the helper's own waits are also 5000 ms. The
  durations were bimodal: about 300 ms or exactly 5 s. So something waited forever; nothing ran slowly.
- **Evidence:** step logs plus the Make field's state at the moment of the press. In the failing run the press
  landed on `{"busy":true,"disabled":true}`, while every passing press saw `busy:false, disabled:false`.
  While the vehicle catalog (makes, models, variants) loads, Make is disabled with a spinner
  (`AddVehicleScreen.tsx:186` `loading={catalog.isLoading}` → `SelectField.tsx:78/89`), so the press was
  dropped, the sheet never opened, and the test waited for an option that could not appear. AV-MM-02 hit it
  most often: as the second test it mounts in about 180 ms (vs. about 500 ms for the first), so its press could
  beat the three catalog requests.
- **Test bug, not app slowness:** the catalog loads in milliseconds, and the disabled + spinner state while it
  loads is intended (AV-MM-04 asserts it). A user sees a short spinner on Make, and a tap during it does nothing,
  like any disabled control. Ruled out: a slow or unmemoised list (option lists are memoised in
  `AddVehicleScreen.tsx:76-77`; passing runs take 220–430 ms), and state updates after unmount (none logged). The one `act(...)` warning in this file (the Book a Service
  wizard store `reset()` from a test that adds a vehicle during a booking) appears in every run, before and
  after the fix, so it is unrelated to the timeouts. Left as is (noise only).
- **Fix:** the test's `choose()` waits until the select is enabled before pressing, which is what a user waits
  for. No retries, no longer timeouts. **Result, 10 runs of the file under the same CPU load:**

| Run | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Tests | 27/27 | 27/27 | 27/27 | 27/27 | 27/27 | 27/27 | 27/27 | 27/27 | 27/27 | 27/27 |
| AV-MM-01 | 392 ms | 294 ms | 300 ms | 349 ms | 434 ms | 322 ms | 362 ms | 300 ms | 300 ms | 427 ms |
| AV-MM-02 | 405 ms | 274 ms | 295 ms | 329 ms | 389 ms | 277 ms | 360 ms | 219 ms | 271 ms | 288 ms |

#### ISS-25 · `documentAutofill` "Reading your document…" checks could miss the spinner (Low, test) · FIXED

- **Reproduction:** **not reproduced as a failure here.** 0 failures in 52 runs of the file: 8 runs with 4
  CPU-bound processes, 8 with 8, and 36 as 4 parallel Jest copies. The recorded failures (§1, 2026-11-30:
  "Reading your document…" / `dl-upload-busy` "not found in time") came from full-suite runs with swap
  nearly full, a pressure this machine didn't show today.
- **Evidence (margin measured instead):** step timing logged in 24 parallel-load runs. The OCR mock answers
  30 ms after the request (`delay(30)`), so the spinner lives about 30 ms, and `findByTestId` checks once, then
  every 50 ms. The test found the spinner 30–38 ms after the request, at or past the end of its window. Once it
  found it **8 ms after the reply had been sent** and passed only because the reply hadn't been processed yet.
  A GC pause or swap at that moment removes the spinner before the check: "Unable to find an element with
  testID: document-insurance-reading" (`documentAutofill.test.tsx:64`) or `dl-upload-busy` (`:158`).
- **Test bug, not the app:** on a device the spinner stays for the whole OCR call (seconds). The race the
  user could hit, leaving the screen while reading, is handled. Unmount aborts the request
  (`useDocumentAutofill.ts:27`), `read()` never rejects (`ocr.service.ts:78-83`), and the hook stops before any
  state update or toast (`:40`). That is now pinned by a test, which fails when the unmount abort is removed.
  A user would not have felt anything.
- **Fix:** the two spinner tests use `ocrRepliesHeld`: the OCR reply waits until the spinner has been
  asserted, then is released inside `act`. No retries and no longer timeouts. New test: "leaving the screen
  while reading: the read is dropped, no 'Could not read' toast afterwards".
- **Result, 10 runs of the file under 8 CPU-bound processes:**

| Run | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Tests | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |
| Insurance read | 1254 ms | 1219 ms | 1270 ms | 1246 ms | 1339 ms | 1256 ms | 1250 ms | 1259 ms | 1180 ms | 1306 ms |
| Licence read | 719 ms | 690 ms | 787 ms | 715 ms | 711 ms | 718 ms | 718 ms | 774 ms | 772 ms | 762 ms |
| Leave mid-read | 781 ms | 766 ms | 750 ms | 851 ms | 791 ms | 830 ms | 772 ms | 713 ms | 792 ms | 725 ms |

#### ISS-26 · `FileUploadCard` picks spent 400 ms of real time inside a 1000 ms wait (Low, test) · FIXED

- **Reproduction:** not reproduced as a failure. 16 of 16 runs passed (8 under 8 CPU-bound processes, plus
  4 parallel copies). The recorded failure (§1, full run 3) didn't name the test.
- **Evidence:** every file-picking test took about 440 ms, and the two-pick test 856 ms. Measured under 4 parallel
  copies: press on a source option → picker called = **409–414 ms (28 samples)**. The source sheet opens the
  picker only after it has closed (`PhotoSourceSheet.tsx:41, 60`). On iOS, `BottomSheet` waits for the Modal's
  `onDismiss`, with a 400 ms fallback timer (`BottomSheet.tsx:59, 128`), and Jest never emits `onDismiss`. So
  each pick waited on the fallback timer inside the next `findBy`'s 1000 ms. A pause of about 580 ms (GC / swap) failed it.
- **Test bug, not the app:** on a device, iOS sends `onDismiss` when the slide-out ends, and Android fires
  "closed" at once (`BottomSheet.tsx:124-126`). The 400 ms is only a safety net, and users don't wait for it.
- **Fix:** in this test file, React Native's Modal is wrapped to send `onDismiss` when it goes from visible to
  hidden, as iOS does. The app code is unchanged. A delivered `onDismiss` and the fallback can't both fire
  (`closedFired`). Picking tests went from about 440 ms to 9–24 ms.
- **Not changed:** every other suite that closes a `BottomSheet` still takes the 400 ms fallback under Jest. A
  global version of this wrapper belongs in `test/setup.ts` (currently uncommitted local changes, so left alone).

#### ISS-27 · `bookService.flow` Places search: a 300 ms debounce inside a 1000 ms wait (Low, test) · FIXED

- **Reproduction:** not reproduced as a failure. 8 of 8 runs passed under 8 CPU-bound processes. The recorded
  failure (§1, full run 1) didn't name the test.
- **Evidence:** I lowered Testing Library's wait limit for this file to find the longest single wait. At 500 ms,
  3 of 3 runs passed under load. At 250 ms, with 4 parallel copies, exactly one test failed in all 4:
  "Places: … search → pick fills the Address", `Unable to find … pickup-suggestion-ChIJ1`. The suggestion
  appears only after the real 300 ms typing debounce (`usePlacesSearch.ts:5`), inside `findBy`'s 1000 ms:
  a margin of about 700 ms. This was the only wait in the file over 250 ms, so it is the likely cause of the
  recorded failure. That can't be proven, because the failing test wasn't recorded.
- **Test bug, not the app:** the debounce is intended (one request per typing pause).
- **Fix:** in that test, a timer with exactly the debounce delay runs on the next tick. The debounce logic still
  runs, and other timers keep their delays. `DEBOUNCE_MS` is exported for this (no behaviour change). After the
  fix, every wait in the file finishes under 250 ms (4 of 4 parallel copies with the 250 ms limit).

**Result, 10 runs of each file under 8 CPU-bound processes:**

| Run | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| `bookService.flow` | 34/34 | 34/34 | 34/34 | 34/34 | 34/34 | 34/34 | 34/34 | 34/34 | 34/34 | 34/34 |
| Places test (whole test) | 492 ms | 538 ms | 430 ms | 562 ms | 486 ms | 563 ms | 502 ms | 489 ms | 820 ms | 572 ms |
| `FileUploadCard` | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |
| Slowest upload test | 93 ms | 74 ms | 69 ms | 92 ms | 71 ms | 68 ms | 71 ms | 65 ms | 84 ms | 71 ms |

### 9.3 Profile % (bug A): what can and can't be said

83% = 5 of 6 counted. Without a live read of the account, the item can't be named from data. ISS-18 shows how
the **email** item ends up missing after a save, which matches both reports. The other possible items are
the photo, or a licence / every vehicle document expired (the 2026-12-01 rule, unchanged). Proposed "Complete"
copy so the user sees what is missing (not applied):

| Missing item | Banner subtitle (under "Your profile is pending") | Button |
|---|---|---|
| email | "83% complete · Add your email" | Complete |
| photo | "83% complete · Add a profile photo" | Complete |
| licence expired | "83% complete · Your driving licence has expired" | Renew |
| every vehicle document expired | "83% complete · Your vehicle documents have expired" | Update |
| no vehicle document | "83% complete · Upload a vehicle document" | Complete |

### 9.4 Manual checklist (needs a hand on the device)

| ID | Steps | Expected |
|---|---|---|
| M-9.1 | Sign In: type a 10-digit number fast, delete, retype | No lag or dropped digits; Send OTP enables at 10 digits |
| M-9.2 | Sign in with your account → My Profile → Contact Edit → enter email → Save → back → My Profile | Email shown, % up by 17. If "Your email wasn't saved" appears instead, run the §9.2 SQL |
| M-9.3 | Same as M-9.2 from onboarding 1/3 (dashboard "Complete" → Next) | Same |
| M-9.4 | Tap the Services tab → search, change Status → open a booking → back; repeat from the Services tile and the drawer's Services row | Same list (titled "Services" in all three) and same detail; tab bar stays; back returns to the list |
| M-9.5 | Start Book a Service from the dashboard | Tab bar hidden in the flow, back on leaving (unchanged) |
| M-9.6 | VoiceOver on the Services tile, the no-vehicle task row and the drawer | Reads "Services, N Records" / "Services. View your vehicle services" / "Services", "Book a Service" |
| M-9.7 | Account without My Bookings view → Services tab | "You don't have permission to do this.", no list, no buttons; tab bar unchanged |

