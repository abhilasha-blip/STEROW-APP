# OCR findings — autofill from an uploaded document

> 2026-11-26 · Sources: `demo.sterow.in` JS chunks **read, never executed** (`driving-license-form-*.js`,
> `index-*.js` (My Vehicles + My Documents), `swagger-*.js` (the public API's own OpenAPI)),
> `docs/api/openapi.json` / `ENDPOINTS.md` #50–52. Earlier notes: `web-profile-dl-findings.md` (OCR),
> `web-vehicle-findings.md` §4, `web-documents-findings.md` §1.

## 1. Two OCR surfaces

| | Web (internal) | Public APP route (what the app may call) |
|---|---|---|
| Licence | `useServerFn(extractDl)({ data: { image } })` | `POST /api/public/v1/ocr/driving-license { image }` (Bearer) |
| RC (vehicle form) | `useServerFn(extractRc)({ data: { image } })` | `POST …/ocr/rc { image }` (Bearer) |
| RC / insurance / PUC / FASTag (My Documents) | `useServerFn(extractDoc)({ data: { table, image } })` | `POST …/ocr/document { table, image }` (Bearer) |

The web only calls its own `/_serverFn/` functions (hashed per build; `check:urls` bans them in the app).
The public routes are the same functions behind the APP envelope: the web's swagger chunk registers
`/ocr/rc` → `extractRcFn`, `/ocr/document` → `extractDocFn`, `/ocr/driving-license` → `extractDlFn`, all
`auth: true`. The app calls **only the public routes**, and only from `src/api/services/ocr.service.ts`.

## 2. Request

- `image`: a **data URL**, `data:<mime>;base64,<…>`, exactly what `FileReader.readAsDataURL(file)`
  produces (the swagger text: *"base64 data URL of the image (data:image/jpeg;base64,...)"*). The web
  sends whatever file was picked (PNG / JPEG / WebP; the DL form also accepts a PDF).
- `table` (documents only): `vdocs_regcertificate` | `vdocs_insurance` | `vdocs_pollution` | `vdocs_fastag`.
- Headers: `Authorization: Bearer <user access token>`, `Content-Type: application/json`.
- The app builds the data URL from the picked file (`readLocalFile` → base64, `src/utils/base64.ts`).
  Photos come from the picker already downscaled (JPEG), so the body stays a few hundred KB.

## 3. Response (as the web reads it)

APP envelope: `200 { data: … }` / `4xx { error: { code, message } }` (openapi: 400 / 401).

**Licence** (`driving-license-form-*.js`):

```js
let t = await extractDl({ data: { image: await toDataUrl(file) } });
setForm(f => ({
  dl_number: t.dl_number || f.dl_number,
  issued_on: t.issued_on || f.issued_on,
  valid_upto: t.valid_upto || f.valid_upto,
  vehicle_classes: t.vehicle_classes.length ? t.vehicle_classes : f.vehicle_classes,
}));
toast.success('Details filled from your licence — please review.');
// catch: toast.error(e.message ?? 'Could not read the licence')
```

→ `{ dl_number: string, issued_on: "YYYY-MM-DD" | "", valid_upto: "YYYY-MM-DD" | "", vehicle_classes: string[] }`.
On save the web sends `dl_number.trim().toUpperCase()`.

**Documents** (`index-*.js`, My Documents):

```js
const n = await extractDoc({ data: { table: type.table, image: dataUrl } });
const count = Object.keys(n).length;
setDraft(d => ({ ...d, form: { ...d.form, ...n } }));   // keys = the table's columns
count ? toast.success(`Filled ${count} field${count > 1 ? 's' : ''} from the document — please review`)
      : toast.info('No details found — please fill the form');
// catch: toast.error(e.message ?? 'Could not read the document')
```

→ a **partial column map of that table** (only what was read):

| Table | Columns the app uses |
|---|---|
| `vdocs_regcertificate` | `registration_number`, `reg_date`, `valid_upto`, `fuel_type`, `chassis_number`, `engine_number`, `colour` (+ `address`, `body_type`, `seating_capacity`, weights: not in the review form) |
| `vdocs_insurance` | `policy_no`, `insurer`, `end_date` (+ `start_date`, `policy_type`, amounts) |
| `vdocs_pollution` | `certificate_no`, `validity_expiry_date` (+ `test_center`, emissions, `result`) |
| `vdocs_fastag` | `fastag_id` (+ `issuer_bank`) |

**RC from the vehicle form** (`/ocr/rc`, `index-*.js`): `{ vehicle_number, rc_number, make, model,
variant, fuel_type, color, chassis_number, registration_year, registration_month }`; the web matches
make / model / variant **names** to the master ids. The app's RC card would use `/ocr/document` (the RC
table's columns, incl. `valid_upto` and `engine_number`, which `/ocr/rc` lacks), with no aliases.

## 4. What the app does with it

- One adapter per document type in `src/services/ocr/` (path, request body, zod schema, field map).
  Only response keys seen in a real response, or the vdocs table's own columns, are mapped: **no
  aliases** (`rc_number`, `color`, `make` + `model`, `maker_model` were removed).
- `src/services/ocr/verified.ts`: which types are confirmed by a live response. Today **only `dl`**.
  RC / Insurance / Pollution / FASTag are never sent: the user gets the manual form and *"We couldn't
  read this document. Please enter the details."* Flip one line per type once its live call confirms
  the adapter.
- `ocrService.read(docType, file)` → `ok { fields } | unavailable | failed { reason }`
  (`reason` includes `unverified`); `docType` = `dl | rc | insurance | pollution | fastag`.
- **Flag `OCR_ENABLED` (`src/config/features.ts`, default `false`)**: off → `unavailable`, no request;
  the user fills the form as today.
- Merge rule: a read value fills a field **only if the field is empty**. A field the user already
  typed keeps their value; a different read value is shown under it with **"Use scanned value"**.
  Dates normalised to `YYYY-MM-DD` (also `DD/MM/YYYY`, `DD-MM-YYYY`, timestamps); numbers upper-case.
- While reading: *"Reading your document..."* on the card / upload box, and Save is disabled
  (Upload documents, Driving Licence).
- Failures (timeout 30 s, 4xx / "could not read", not the adapter's shape, nothing read, `confidence`
  < 0.5) → the same review form in manual mode with the message above.
- Review form: every field editable; the read ones marked *"Auto-filled – please check"*.

## 5. Live probe of the public route (2026-11-26, one call, approved)

Exactly **one** call, no retry: `scripts/probe-ocr.ts --yes`. The shape only (no token, no image, no
values) is in `docs/api/examples/ocr.driving-license.probe.json`.

| | |
|---|---|
| Request that worked | `POST https://demo.sterow.in/api/public/v1/ocr/driving-license`, `Authorization: Bearer <access token of the test account 9999999999>`, `Content-Type: application/json`, body `{ "image": "data:image/png;base64,<…>" }` (the DUMMY `design/onboarding/sample-dl.png`, a PNG data URL as-is) |
| Status | **200** |
| Time | **4.9 s** (4927 ms, incl. upload of the ~PNG body) |
| Envelope | `{ "data": { … } }` (the APP envelope; the app's client unwraps `data`) |

Every field returned:

| Field | Type in this response | Notes |
|---|---|---|
| `data.dl_number` | string (non-empty) | Read from the sample card. |
| `data.issued_on` | string, **empty** (`""`) | The sample shows no issue date. |
| `data.valid_upto` | string, **empty** (`""`) | The sample shows no validity. |
| `data.vehicle_classes` | array, **empty** (`[]`) | |
| confidence | **not present** | No confidence field at any level. |

So the public route matches the web's internal shape exactly (`{ dl_number, issued_on, valid_upto,
vehicle_classes }`); missing values come back as `""` / `[]` (not `null`, not left out). The app's
parser already handles this: empty values are dropped, so a partial read pre-fills only the number and
keeps what the user had for the dates. The confidence check stays defensive (unused by this route).
Date format for a filled date could not be seen (both empty on the sample); the app accepts
`YYYY-MM-DD`, timestamps and `DD/MM/YYYY`. `/ocr/document` and `/ocr/rc` were **not** probed (one call only).

## 5b. Live probe of `/ocr/document` (2026-12-14, approved: one call each for RC, Insurance, Pollution, FASTag)

Script: `scripts/probe-ocr-documents.ts --yes --images <dir>`. The body is `{ table, image }` with each
type's table (`vdocs_regcertificate`, `vdocs_insurance`, `vdocs_pollution`, `vdocs_fastag`). The images are
generated, clearly marked DUMMY samples with invented values (not committed). `design/onboarding/sample-rc.png`
was **not** used: it looks like a real card (state emblems, a named owner and an address, no DUMMY mark).

**Result: no OCR call was made.** Signing in with the test login (`/auth/otp/request` + `/auth/otp/verify`,
as `probe-ocr.ts` does) answered **HTTP 400**, so the run stopped before the first OCR request (no retry, as
approved). The script now prints both sign-in steps' status and the server's `error.code` / `error.message`.

One approved diagnostic sign-in (same day) gave the reason:

| Step | Status | Server error |
|---|---|---|
| `POST /auth/otp/request` (test number, purpose `signin`) | 400 | `bad_request`: "Static test OTP is disabled or expired. Use your password." |
| `POST /auth/otp/verify` (no `requestId`, since step 1 returned none) | 400 | `bad_request`: "Required" |

The backend has **turned off the static test OTP** for the test account. Not a rate limit. Again no OCR
call was sent. Before the document shapes can be probed, the test account needs the static OTP re-enabled,
or approval to sign in with the test account's password (`/auth/signin-mobile`).

**Re-checked 2026-12-14 (approved: one diagnostic sign-in, then OCR only if it signed in).** The script now
makes one sign-in, prints its outcome (status and server error only, never a token), and gives each type its
one call even if an earlier type failed. The sign-in was refused again in exactly the same way:

| Step | Status | Server error |
|---|---|---|
| `POST /auth/otp/request` (test number, purpose `signin`) | 400 | `bad_request`: "Static test OTP is disabled or expired. Use your password." |
| `POST /auth/otp/verify` (OTP sent straight after; no `requestId` returned) | 400 | `bad_request`: "Required" |

This is not a rate limit. No OCR request was sent for any type. The password route was not tried, because it
wasn't approved.

So the response shapes of RC / Insurance / Pollution / FASTag are still **unconfirmed**: the adapters are
unchanged and `verified.ts` keeps them off (manual entry). `OCR_ENABLED` stays `false`. To unblock this, the
backend needs to re-enable the static test OTP for 9999999999, or the password sign-in needs approval.

## 6. Open questions for the backend

1. Is the public `/ocr/*` billed per call (OCR provider)? Any rate limit per user?
2. Exact response of `/ocr/driving-license` and `/ocr/document` through the APP envelope
   (`{ data: { … } }`?), and the error code / message when nothing can be read.
3. Is a PDF accepted as the `image` data URL (the web DL form allows PDFs)?
4. Consent / privacy wording for sending a licence image to the OCR provider.
