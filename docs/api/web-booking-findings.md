# STEROW "Book a Service" flow — web behaviour report (for the mobile app)

Site: `https://demo.sterow.in` (signed-in customer account). Backend: Supabase project host `pasyjiqmhpdoenozscwt.supabase.co` (REST `/rest/v1`, RPC `/rest/v1/rpc`, Storage `/storage/v1`, Auth `/auth/v1`).
Captured on 2026-11-26 (IST). All tokens, `apikey`/`Authorization` values, cookies, signed-URL query strings, UUIDs and phone numbers are redacted (`<uuid>`, `<phone>`, `token=REDACTED`).

**How this was captured.** Request/response bodies were recorded with a temporary in-page `fetch` wrapper (method, URL, status, JSON body; headers were never recorded). It does not see WebSocket/Realtime traffic or non-`fetch` requests. **Request headers were not captured**, so header behaviour below (apikey, Bearer JWT, `Prefer`) is inferred, not observed.

**Test data I created (with your approval):** vehicle `TEST0001` (Hyundai Verna 1.6 VTVT SX, fake RC `TESTRC0001`) and booking `BK-71390C91` (status `requested`). I did **not** cancel or reschedule it. A placeholder phone was used for pickup. Please clean both up.

---

## 1. Flow diagram

```
/my-services/book-service  (menu link; resolves to /book-service)
   │  page load: user_details, user_roles, menus, my_permissions, notifications, booking_controls
   ▼
[1 Vehicle] ── "Add another vehicle" dialog (Manual | Upload RC) ──► POST user_vehicles
   │  selecting a vehicle (or page load with a vehicle) triggers the catalog RPCs below
   │  odometer field required (>= previous reading)
   ▼
[2 Services] request type: Packages | Raise your concern | Custom service
   ▼
[3 Service Center] search (client-side) · My Location · sort: Best Match / Nearest / Name
   ▼
[4 Slot & Pickup/Drop] date chips → slot chips → logistics mode → addresses → payment
   ▼  "Submit booking"
POST service_bookings → POST booking_packages → POST booking_logistics   (3 sequential calls)
   ▼
Success screen ("Booking successfully completed") → [Go to My Bookings] / [Book another]
   ▼
/my-bookings (menu: /my-services/my-bookings)  →  /bookings/<booking_id>  (detail / management)
```

Steps 2→3 and 3→4 made **no** network calls except `booking_branch_schedule(_branch)` when entering step 4. Everything else is preloaded when step 1 completes.

---

## 2. API table

`Web-internal?` = `/_serverFn/<hash>` (TanStack server function; hash is build-specific, not a stable API).

### Page load (every authenticated page)

| Step | Method | URL | Request | Response shape | Web-internal? / mobile equivalent |
|---|---|---|---|---|---|
| Entry | GET | `/rest/v1/user_details?select=*&id=eq.<uid>` | — | 1 row | Public: same call |
| Entry | GET | `/rest/v1/user_roles?select=roles(name)&user_id=eq.<uid>` | — | `[{roles:{name}}]` | Public |
| Entry | GET | `/rest/v1/menus?select=*&order=sort_order.asc` | — | rows: `id,name,path,icon,parent_id,sort_order,is_active,created_at,is_admin_page,route_path,deleted_at,deleted_by` | Public |
| Entry | POST | `/rest/v1/rpc/my_permissions` | `{}` | `[{menu_id,can_view,can_create,can_edit,can_delete}]` | Public RPC |
| Entry | GET | `/rest/v1/notifications?select=id,kind,title,body,link,is_read,created_at&user_id=eq.<uid>&is_active=eq.true&order=created_at.desc&limit=100` | — | rows | Public |
| Entry | GET | `/rest/v1/booking_controls?select=rewards_referrals_enabled,referral_reward_points,reward_claim_enabled,reward_points_per_currency&id=eq.true` | — | `{rewards_referrals_enabled:bool, referral_reward_points:100, reward_claim_enabled:false, reward_points_per_currency:100}` | Public |
| Entry | GET | `/storage/v1/object/sign/branding/...?token=REDACTED`, `/storage/v1/object/sign/avatars/<uid>/...?token=REDACTED` | — | signed image | Storage signed URLs |
| Entry | POST | `/__l5e/trackevents` | analytics | 202 | Web analytics, ignore |

### Step 1 — Vehicle

| Method | URL | Request | Response shape | Notes |
|---|---|---|---|---|
| GET | `/rest/v1/user_vehicles?select=id,vehicle_number,fuel_type,transmission_type,color,current_odometer,last_service_date,make:vehicle_make_master(name),model:vehicle_model_master(name),variant:vehicle_variant_master(variant_name)&is_active=eq.true&order=...` | — | rows: `id,vehicle_number,fuel_type,transmission_type,color,current_odometer,last_service_date,make{name},model{name},variant{variant_name}` | Active vehicles only (`is_active=eq.true`). Empty state: "You have no vehicles yet." |
| POST | `/rpc/my_vehicle_access` | `{}` | `[{vehicle_id, access:"owner"}]` (only `owner` seen) | Sharing/role check. Returned **3** owner rows although only 1 active vehicle shows — see Unknowns |
| POST | `/rpc/my_bookable_vehicles` | `{}` | `["<vehicle uuid>", ...]` (array of ids) | Which vehicles may be booked. Still returned the vehicle after a booking existed |
| POST | `/rpc/vehicle_latest_odometer` | `{"_vehicle":"<uuid>"}` | number (e.g. `1000`) | Source of "Previous reading" |
| GET | `/rest/v1/vehicle_make_master?select=id,name,is_active&order=name.asc` | — | 34 rows | Loaded when Add-vehicle dialog opens |
| GET | `/rest/v1/vehicle_model_master?select=id,name,make_id,is_active&order=name.asc` | — | rows | |
| GET | `/rest/v1/vehicle_variant_master?select=id,variant_name,model_id,fuel_type,transmission_type,is_active&order=variant_name.asc` | — | 3 rows in this environment | Picking a variant auto-fills fuel type and transmission |
| POST | `/rest/v1/user_vehicles` | see §4 | `{"id":"<uuid>"}` **201** | Toast: "Vehicle saved" |
| GET | `/rest/v1/user_addresses` | — | `[]` | Saved addresses (empty for this user). Not used by the form I saw (pickup sent `address_id: null`) |

### Step 2 — Services (preloaded, no calls on entering the step)

| Method | URL | Request | Response shape |
|---|---|---|---|
| POST | `/rpc/booking_package_catalog` | `{}` | `[{id, name, description:null, price:number, discounted_price:number\|null, service_names:string[]}]` (3 rows) |
| POST | `/rpc/booking_service_catalog` | `{}` | `[{id, name, description:null, price, discounted_price, category_id, category_name}]` (9 rows) |

Price display: `discounted_price` shown large, `price` struck through (e.g. Advanced Service ₹2,799 / ₹3,192). Basic Service has `discounted_price: null`, so only ₹1,599 shows.

### Step 3 — Service centre (preloaded)

| Method | URL | Request | Response shape |
|---|---|---|---|
| POST | `/rpc/booking_centers` | `{}` | `[{branch_id, vendor_id, vname, brand_names:string[], multibrand:bool, branch_name, address, city, state, pin_code, main_branch:bool, latitude:null, longitude:null, phone}]` (1 row; lat/lng were `null`) |

### Step 4 — Slot, pickup/drop

| Method | URL | Request | Response shape | Web-internal? |
|---|---|---|---|---|
| POST | `/rpc/booking_branch_schedule` | `{"_branch":"<uuid>"}` | `{"hours":[{"day_of_week":int,"from_time":"HH:MM:SS","to_time":"HH:MM:SS"}],"holidays":[]}` | Public RPC |
| POST | `/_serverFn/<hash>` (address autocomplete) | `{data:{input:{input:"<text>", sessionToken:"<uuid>"}}}` (seroval-encoded) | list of `{id:"ChIJ…" (Google place_id), text:"<description>"}` | **Web-internal** wrapper over Google Places Autocomplete. Mobile: call Places Autocomplete directly with your own key, or ask backend for a public edge function |
| POST | `/_serverFn/<hash>` (place details) | `{data:{placeId:"ChIJ…", sessionToken:""}}` | `{address_line1, city, district, state, country, pin_code, latitude, longitude, formatted}` (all strings except lat/lng numbers) | **Web-internal** wrapper over Place Details. Same note |

### Step 5 — Submit (see §4 for bodies)

| # | Method | URL | Response |
|---|---|---|---|
| 1 | POST | `/rest/v1/service_bookings` | **201** `{"id":"<uuid>","booking_no":"BK-71390C91"}` |
| 2 | POST | `/rest/v1/booking_packages` | **201**, empty body |
| 3 | POST | `/rest/v1/booking_logistics` | **201**, empty body |
| 4–11 | refetch | `my_vehicle_access`, `booking_package_catalog`, `my_bookable_vehicles`, `booking_service_catalog`, `user_addresses`, `booking_centers`, `vehicle_latest_odometer`, `user_vehicles` | wizard state reset |

No separate notification, payment, price or OTP call was made by the browser at submit. Any notification or status-history row is created server-side (see §3).

### After booking

| Screen | Method | URL | Notes |
|---|---|---|---|
| My bookings | GET | `/rest/v1/service_bookings?select=*&order=...` | all columns (see §3) |
| My bookings | GET | `/rest/v1/booking_estimations?select=*&order=...` | `[]` for new booking |
| My bookings | GET | `/rest/v1/booking_packages?select=*` | columns: `id,booking_id,item_type,package_id,package_name,concern_text,input_method,price,created_at,updated_at,service_id` |
| My bookings | POST | `/rpc/my_booking_roles` | `{admin:bool, driver_ids:[], vendor_ids:[], technician_ids:[]}` — drives which actions show ("Actions shown depend on your role") |
| My bookings | GET | `/rest/v1/services_packages?select=id,service_ids`, `/services_list?select=id,name,department_id&is_active=…`, `/spare_parts_catalog?select=id,name,tax_pct,part_number&is_active=…`, `/vendor_technicians?select=id,expertise,department_ids` | lookup tables loaded with the list |
| Detail `/bookings/<id>` | GET | `/booking_status_history?select=*`, `/booking_invoices_payments?select=*`, `/booking_cash_collections?select=*`, `/booking_inspections?select=*`, `/booking_logistics?select=*`, `/booking_technicians?select=*`, `/vendor_spare_part_prices?select=vendor_id,part_id,price,tax_pct` | |
| Detail | POST | `/rpc/booking_labels` | `[{booking_id, vehicle_number, vehicle_label, customer_name, customer_phone, center_name, branch_name, branch_address}]` |
| Detail | POST | `/rpc/booking_staff` | `[]` until driver/technician assigned |
| Detail | POST | `/storage/v1/object/list/booking-files` | storage bucket **`booking-files`** (photos/videos; UI says "Files stay available for 7 days after upload.") |

**Errors:** I did not trigger any HTTP error response. The only validation message seen is client-side (§6). Supabase error JSON shape for failures is therefore **unknown**.

---

## 3. Booking record

### `service_bookings` (all columns returned by `select=*`)

| Column | Type (observed) | Set by | Notes |
|---|---|---|---|
| `id` | uuid | DB | |
| `booking_no` | text `BK-XXXXXXXX` | DB | returned from insert |
| `customer_id` | uuid | DB (not in request) | presumably `auth.uid()` default |
| `vehicle_id` | uuid | client, **required** | |
| `vendor_id` | uuid | client, **required** | from `booking_centers.vendor_id` |
| `vbranch_id` | uuid | client, **required** | from `booking_centers.branch_id` |
| `booking_odometer` | int | client, **required** | must be ≥ latest odometer |
| `concern_text` | text\|null | client | null for packages; used by "Raise your concern" (inferred) |
| `talk_to_technician` | bool | client | `false` sent |
| `slot_date` | date `YYYY-MM-DD` | client, **required** | |
| `slot_start` / `slot_end` | text `HH:MM` | client, **required** | |
| `logistics_mode` | text | client, **required** | observed `both` (= Pickup & Drop). Others unknown |
| `payment_preference` | text | client | observed `cod` |
| `status` | text | DB default (not in request) | observed `requested` |
| `status_note` | text\|null | server | |
| `driver_id`, `technician_id` | uuid\|null | server | |
| `technician_response` | null | server | |
| `cancel_reason`, `cancelled_at` | null | server | set on cancel |
| `accepted_at` | null | server | set when centre accepts |
| `vendor_assigned_at` | timestamp | server | set at creation |
| `technician_assigned_at`, `driver_assigned_at` | null | server | |
| `is_active` | bool | server | |
| `created_at`, `updated_at` | timestamptz | server | |
| `deleted_at`, `deleted_by` | null | server | soft delete |

### `booking_packages` (one row per selected item)
Required in request: `booking_id`, `item_type` (`"package"` observed), `package_id`, `package_name`, `price`. Other columns returned: `concern_text`, `input_method`, `service_id`, `created_at`, `updated_at` (nulls here; presumably used by custom-service and concern items — **inferred, not observed**).

### `booking_logistics` (one row per leg)
`booking_id`, `leg` (`pickup` | `drop`), `confirm_later` (bool), `address_text`, `contact_phone`, `address_id` (null). No latitude/longitude was sent even though place details returned them. Detail page shows each leg with status "Pending".

### `booking_status_history`
`id, booking_id, from_status, to_status, changed_by, note, created_at`. First row created automatically: `from_status: null → "requested"`, note "Booking created" (created server-side, not by the browser).

### Status values (UI labels from the My Bookings Status filter, in dropdown order)
Requested → Accepted / Rejected → Picked up → At service center → Estimate sent → Estimate approved / Estimate rejected → In service → Service completed → Invoiced → Paid → Out for delivery → Delivered; plus Cancelled.
Only the DB value `requested` was observed; the other DB strings (likely snake_case) are **unknown**. The order above is the dropdown order, not a verified state machine.

---

## 4. Redacted JSON examples

**Vehicle create** — `POST /rest/v1/user_vehicles` → 201 `{"id":"<uuid>"}`
```json
{"vehicle_number":"TEST0001","make_id":"<uuid>","model_id":"<uuid>","variant_id":"<uuid>",
 "fuel_type":"Petrol","transmission_type":"Manual","color":null,"rc_number":"TESTRC0001",
 "registration_year":null,"registration_month":null,"chassis_number":null,
 "current_odometer":1000,"last_service_date":null,"is_active":true,
 "rc_document":null,"entry_method":"manual"}
```
Form: required = Vehicle number, Make, Model, Variant, Fuel type, Transmission, RC number, Current odometer; optional = Color, Registration month/year, Chassis number, Last service date, Active switch. `Upload RC` tab accepts a photo/PDF (max 5 MB) and prefills (`entry_method` presumably `rc_upload`); I did not upload, so that call is unknown.

**Vehicle list item**
```json
{"id":"<uuid>","vehicle_number":"TEST0001","fuel_type":"Petrol","transmission_type":"Manual","color":null,
 "current_odometer":1000,"last_service_date":null,
 "make":{"name":"Hyundai"},"model":{"name":"Verna"},"variant":{"variant_name":"1.6 VTVT SX"}}
```

**Package catalog item**
```json
{"id":"<uuid>","name":"Advanced Service","description":null,"price":3192,"discounted_price":2799,
 "service_names":["AC Filter Replacement","Air Filter Replacement","Coolant Topup (200ml)","Engine Flushing","Engine Oil Replacement","Gear Oil Topup","Heater/Spark Plug Checking","Oil Filter Replacement"]}
```
Basic Service ₹1,599 (no discount), Comprehensive ₹2,149 (struck ₹2,444).

**Service catalog item (custom)**
```json
{"id":"<uuid>","name":"AC Filter Replacement","description":null,"price":349,"discounted_price":299,"category_id":"<uuid>","category_name":"ESSENTIAL SERVICES"}
```
Categories seen: Essential Services, Interior (spelled "INTERIROR" in the UI), Long Ride Services, Performance Services. 9 services.

**Centre item**
```json
{"branch_id":"<uuid>","vendor_id":"<uuid>","vname":"Kun Hyundai Service Centre","brand_names":["Hyundai"],"multibrand":false,
 "branch_name":"Kun Hyundai Kondapur","address":"<street>, Kondapur, Hyderabad","city":"Hyderabad","state":"Telangana","pin_code":"<pin>",
 "main_branch":true,"latitude":null,"longitude":null,"phone":"<phone>"}
```
(`brand_names` content is assumed; its type is array.) Card shows `"<vname> - <branch_name>"`, a "Head office" badge (from `main_branch`), "No ratings yet", address, distance (`—`).

**Slots** — `POST /rpc/booking_branch_schedule {"_branch":"<uuid>"}`
```json
{"hours":[{"day_of_week":1,"from_time":"09:30:00","to_time":"12:30:00"},
          {"day_of_week":2,"from_time":"12:30:00","to_time":"14:30:00"}],"holidays":[]}
```
Resulting UI: Mon 30 Nov → 9:30–10:30, 10:30–11:30, 11:30–12:30; Tue 01 Dec → 12:30–1:30 PM, 1:30–2:30 PM. So slots are **1-hour windows cut client-side** from opening hours, and there are no slot ids.

**Booking create** — three calls
```json
POST /rest/v1/service_bookings
{"vehicle_id":"<uuid>","booking_odometer":1200,"vendor_id":"<uuid>","vbranch_id":"<uuid>",
 "concern_text":null,"talk_to_technician":false,"slot_date":"2026-11-30","slot_start":"09:30","slot_end":"10:30",
 "logistics_mode":"both","payment_preference":"cod"}
→ 201 {"id":"<uuid>","booking_no":"BK-71390C91"}

POST /rest/v1/booking_packages
[{"booking_id":"<uuid>","item_type":"package","package_id":"<uuid>","package_name":"Basic Service","price":1599}]
→ 201

POST /rest/v1/booking_logistics
[{"booking_id":"<uuid>","leg":"pickup","confirm_later":false,"address_text":"Kondapur, Hyderabad, Telangana, India","contact_phone":"<phone>","address_id":null},
 {"booking_id":"<uuid>","leg":"drop","confirm_later":true,"address_text":"To be confirmed after service completion","contact_phone":"<phone>","address_id":null}]
→ 201
```
`price` is sent by the client (client-trusted; see Unknowns). The drop leg reused the pickup phone.

**Booking list/detail row** (`service_bookings select=*`, values redacted/nulls omitted)
```json
{"id":"<uuid>","booking_no":"BK-71390C91","customer_id":"<uuid>","vehicle_id":"<uuid>","vendor_id":"<uuid>","vbranch_id":"<uuid>",
 "slot_date":"2026-11-30","slot_start":"09:30:00","slot_end":"10:30:00","logistics_mode":"both","status":"requested",
 "payment_preference":"cod","talk_to_technician":false,"booking_odometer":1200,"is_active":true,
 "created_at":"2026-11-26T07:54:39Z","vendor_assigned_at":"<ts>"}
```
List columns shown: S.No, Booking no, Date (created, with time), Vehicle (number + label), Service center (vendor + branch), Slot (`YYYY-MM-DD` + `HH:MM–HH:MM`), Status, Actions ("Open"). Table has search, per-column filters (Booking no, Date, Vehicle, Service center, Status), 25 rows/page.

---

## 5. Master data and location

- **Vehicle masters:** `vehicle_make_master` (id, name, is_active; 34 rows) → `vehicle_model_master` (id, name, make_id, is_active) → `vehicle_variant_master` (id, variant_name, model_id, fuel_type, transmission_type, is_active; only 3 rows here). In the dropdown, Hyundai showed only "Verna", so the model list appears limited to models that have variants.
- **Service catalogue:** `booking_package_catalog` (packages with `service_names`) and `booking_service_catalog` (individual services with categories); underlying tables seen: `services_packages(id, service_ids)`, `services_list(id, name, department_id, is_active)`.
- **Centres:** `booking_centers` RPC returns all centres in one call (no pagination, no server-side filter/sort/distance). Underlying: vendors/branches (`vendor_id`, `branch_id`, `vbranch_id`).
- **Branch schedule:** `booking_branch_schedule` (weekly hours + holidays).
- **Other tables used later:** `booking_estimations`, `spare_parts_catalog`, `vendor_spare_part_prices`, `vendor_technicians`, `booking_technicians`, `booking_inspections`, `booking_invoices_payments`, `booking_cash_collections`, `booking_status_history`, `booking_controls` (single settings row `id=true`).
- **Permissions (`my_permissions` joined to `menus`):** Book Service (`/my-services/book-service`) = view, create, edit (no delete); My Bookings (`/my-services/my-bookings`) = view, edit (no create/delete). Only the 9 first menu rows could be joined; others unreadable from my truncated capture.
- **Location:** The browser made **no** geolocation or distance call. The UI has a "My Location" button, an address-bar hint "Allow location access to see distances.", and sort modes Best Match / Nearest / Name. Distance appears to be computed in the browser from `latitude`/`longitude` once location is granted; for this centre lat/lng were `null`, so distance showed "—". I did not click "My Location" (it triggers a browser permission prompt), so the exact behaviour is **unverified**. Search ("Search by service center name, area or pincode") is client-side: typing made no network call.
- **Addresses:** Pickup/drop fields = "Search your location…" (Google Places autocomplete via web-internal server function), a "Use my current location" button (crosshair), a free-text Address textarea, and Contact number. Selecting a suggestion fills the Address textarea with `formatted`. The key is held server-side. Place `latitude`/`longitude`/`pin_code` come back but were **not** stored in `booking_logistics`.
- **Storage buckets seen:** `branding`, `avatars` (signed URLs), `booking-files` (photos/videos on booking detail). No voice upload was observed.

---

## 6. UI strings (verbatim)

**Step 1** — "Book Service" · "Book a service for your vehicle in a few steps." · "1. Choose Vehicle" · "Select the vehicle you want to service" · "You have no vehicles yet." · "Add another vehicle" · "Vehicle selected" · "Choose a vehicle to begin." · "You can change this vehicle before confirming your booking." · "Current odometer (km)" · "Previous reading: 1,000 km" · **validation:** "Enter a whole reading of at least 1,000 km." · Dialog: "Add vehicle" · "Fields marked * are required." · tabs "Manual" / "Upload RC" · "Choose a photo or PDF of your RC (max 5 MB)" · "We'll fill in the details from your RC. You can review and correct them before saving." · buttons "Cancel", "Save vehicle" · **toast:** "Vehicle saved".

**Step 2** — "2. Choose Service" · "Select a service type and choose the services required" · cards "Packages — Common service packages", "Raise your concern — Report an issue or get help", "Custom service — Pick individual services" · "Select one or more packages" · "Custom services" · "Choose the individual services you need" · "Describe your concern" · "Type or speak the issues with your vehicle" · placeholder "e.g. Brakes squeak, AC not cooling..." · counter "0/500" · "Speak" · "Talk to Technician" (summary Request type becomes "Talk to Technician") · "Booking summary" · "Additional services and charges, if any, will be confirmed in the estimate."

**Step 3** — "3. Choose Service Center" · "Find the best service center for your vehicle" · "My Location" · "Sort by" · "Best Match" / "Nearest" / "Name" · "Allow location access to see distances." · "Search by service center name, area or pincode" · "Head office" · "No ratings yet" · **empty state:** "No service centers found." · "You can compare distance and service options."

**Step 4** — "4. Slot & Pickup/Drop" · "Choose your date and time, then pickup & drop-off" · "Date & Time" · "Choose your preferred date and time slot" · "Self drop & collect — I will bring and collect my vehicle" · "Pickup & Drop — We'll pick up, service and drop it back" · "Pickup only — We pick up, you collect" · "Drop only — You bring it, we drop it back" · "Pickup Address" · "Drop Address" · "Same as pickup address" · "Confirm drop address after service completion" · "Contact number" · "Payment" · "How would you like to pay when your vehicle is dropped back?" · "Pay online — Pay the invoice online before delivery" · "Cash on delivery — Pay the driver by cash/UPI at drop" · summary "Drop address: Confirm after service" · "You will receive an estimate before any work begins." · buttons "Back", "Submit booking" (shows "Booking…" while submitting).

**Success** — "Booking successfully completed" · "Your booking number is BK-71390C91. Kun Hyundai Service Centre will review it shortly." · buttons "Go to My Bookings", "Book another". (A toast on success was not observed.)

**My bookings** — "My Bookings" · "Your bookings and their progress. Actions shown depend on your role." · "Filters" · "No records" · "Open".

**Detail** — "Booking BK-71390C91" · "Booking management" · "Consultation: Not requested" · "Driver: Not assigned" · "Technician: Not assigned" · "Your booking" · "Waiting for the center to accept · 9:03" · "Free cancellation ends in 9:03" · "If the center doesn't accept within 10 minutes, you can send this booking to another center." · "Reschedule" · "Cancel booking" · "Requested services" · "Pickup / drop" · "Pending" · "Address to be confirmed after service completion" · "Change drop address" · "Inspections" · "No inspections yet." · "Add photos" · "Save inspection" · "Service gallery" · "Files stay available for 7 days after upload." · "No photos or videos yet." · "Estimate" · "Available once a technician is assigned." · "No estimate yet." · "Service booking logs" · "Requested — Booking created".

**Reschedule dialog** — "Reschedule booking" · "Current slot: 2026-11-30 9:30 AM" · date chips, time chips · "Close" · "Save new slot".

**Cancel dialog** — "Cancel booking BK-71390C91" · "Tell us why you're cancelling." · reasons "Change of plans", "Booked by mistake", "Found another service center", "Price too high" · textarea "Reason for cancelling" · "Keep booking" · "Cancel booking" (disabled until a reason is given). Backend columns `cancel_reason`, `cancelled_at` exist. **The cancel and reschedule calls were not executed, so their endpoints are unknown.**

**Other** — Notifications panel: "Notifications", "Mark all read". Existing notifications (kinds `welcome`, `profile`, `vehicle`) had `link` fields like `/dashboard`, `/profile`, `/my-vehicles`.

---

## 7. Unknowns for the backend team

1. **Cancel, reschedule, "change drop address", "send to another centre"**: which table/RPC and what payload? (Not executed.) Is the 10-minute free-cancellation / re-route window enforced server-side or just a client timer?
2. **Atomicity:** booking creation is three separate inserts (`service_bookings` → `booking_packages` → `booking_logistics`). If step 2 or 3 fails, an orphan booking remains. Is there (or should there be) a single RPC for the app?
3. **Price trust:** `price` is sent by the client in `booking_packages`. Is it validated against the catalogue server-side?
4. **Capacity / double booking:** no availability or capacity call was seen; slots are derived client-side from `hours`. Is capacity per slot or per day enforced on insert? What are the error messages? Max booking horizon is also unknown (only the next Mon and Tue showed; horizon is somewhere under about 10 days).
5. **One booking per vehicle?** `my_bookable_vehicles` still returned the vehicle after a `requested` booking existed. Is there a rule, and what error does it return?
6. **Enumerations:** DB values of `status` (only `requested` seen), `logistics_mode` (only `both` seen; others presumably for self/pickup/drop), `payment_preference` (only `cod`), `booking_packages.item_type` (only `package`; what for custom services and concerns?), and `input_method` (text vs voice).
7. **Concern and voice:** how a typed or spoken concern is stored (`concern_text` on the booking or on a `booking_packages` row?), where voice notes are uploaded (bucket/path), and what "Talk to Technician" triggers.
8. **Location:** how "My Location" and "Nearest" work (client geolocation + client haversine vs RPC with lat/lng). Why `latitude`/`longitude` are null on centres, and whether pickup lat/lng should be stored (`booking_logistics` has no such columns in the payload).
9. **Address API for mobile:** the autocomplete and place-details calls are `/_serverFn/<hash>` only. Does a public equivalent exist, or should the app use Google Places directly (which key)? Is `user_addresses` (empty here) meant for saved addresses (`address_id`)?
10. **`my_vehicle_access` returned 3 owner rows** while the account had no vehicles before and one active vehicle after. Are there inactive/soft-deleted vehicles owned by this user?
11. **Notifications:** no browser call created a booking notification, and none appeared for the customer within ~2 minutes of booking. Which events create `notifications` rows (DB triggers?), and are push/email/SMS sent? Is Realtime used (not visible to my capture)?
12. **Payments/OTP:** none occurred in the booking flow. "Pay online" is offered but the payment provider and when it is invoked (after `Invoiced`) are unknown. No OTP step was seen at booking or pickup.
13. **Role rules:** `my_booking_roles` flags (admin, driver, vendor, technician) change the actions shown on My Bookings. What can a normal customer do beyond Open/Cancel/Reschedule/Change drop address at each status?
14. **Headers/PostgREST usage:** which `Prefer`/`Accept` headers produce the `{id, booking_no}` single-object insert response (not captured).
15. **Data cleanup:** vehicle `TEST0001` and booking `BK-71390C91` were created for this capture.
16. **Typos:** category label "INTERIROR" appears on the site.
