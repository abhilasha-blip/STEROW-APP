# Driving licence save failed with "Something went wrong" (42P10)

> 2026-11-30 · Reproduced against demo with the test login (9999999999). App fixed; nothing applied on the
> server.

## What happened

Onboarding 2/3 (and My Profile → Driving Licence) uploaded the file, then saved the row with
`upsert(row, { onConflict: 'user_id' })`. Demo now answers every such request with:

```http
POST /rest/v1/user_driving_licenses?on_conflict=user_id&select=*
HTTP/1.1 400 Bad Request

{ "code": "42P10", "details": null, "hint": null,
  "message": "there is no unique or exclusion constraint matching the ON CONFLICT specification" }
```

So `user_driving_licenses.user_id` no longer has a (full) unique constraint. It was probably replaced by a
partial unique index for soft-deleted rows (see `dl-hidden-row-42501.md`), and PostgREST's `on_conflict`
can't target a partial index. The upload had already succeeded, so each attempt left an orphan file in
`driving-licenses/<uid>/` (the test account has several).

The app showed the generic message because `42P10` wasn't mapped and the screen's `onError` didn't log
the error.

## App fix

- `saveDrivingLicense` (src/api/services/drivingLicense.service.ts): read the user's visible row, then
  `PATCH …?id=eq.<id>`, else `POST` (no `on_conflict`). An insert that loses a race (23505) is retried as
  an update. Verified on demo: the update path returns 200 (same values, nothing else changed).
- Failures are logged in dev with their stage (`upload` / `save`), HTTP status, code and message.
- Specific messages: 42P10 / 42703 / 42P01 / PGRST2xx → "problem on our side"; 23502 / 23514 / 22xxx →
  "some details weren't accepted"; PGRST116 → "not allowed"; storage policy 403 → "not allowed"; unknown
  upload / save failures → "couldn't upload" / "couldn't save"; generic only as the last fallback.

## For the backend team (diagnostic only, NOT applied)

```sql
-- What enforces one licence per user now?
select conname, pg_get_constraintdef(oid)
from pg_constraint where conrelid = 'public.user_driving_licenses'::regclass;

select indexname, indexdef
from pg_indexes where schemaname = 'public' and tablename = 'user_driving_licenses';
```

The app no longer needs a unique constraint on `user_id`. If the web still uses
`upsert(..., { onConflict: 'user_id' })`, it fails the same way.
