import React from 'react';
import { http, HttpResponse } from 'msw';
import { act, renderHook } from '@testing-library/react-native';
import { getSupabase, __resetSupabaseForTests } from '@/api/supabase';
import { strings } from '@/constants/strings';
import { useSubmitBooking } from '@/hooks/booking/useSubmitBooking';
import { BookingRolledBackError, bookingService, PartialBookingError, type SubmitProgress } from '@/services/bookingService';
import { ITEM_TYPE } from '@/constants/bookingEnums';
import type { BookingCentre, CatalogService } from '@/services/bookingTypes';
import { initialWizardValues, useBookingWizardStore, type WizardValues } from '@/store/bookingWizardStore';
import { buildLogisticsRows, buildPackageRows, buildServiceBooking } from '@/utils/booking/requestBody';
import { BOOKING_ID, BOOKING_NO, bookingBackend } from '../../../test/msw/booking';
import { makeSession } from '../../../test/msw/fixtures';
import { server } from '../../../test/msw/server';
import { urls } from '../../../test/msw/urls';
import { Providers, resetAppState } from '../../../test/render';

const CENTRE: BookingCentre = {
  branchId: 'branch-1', vendorId: 'vendor-1', vendorName: 'Kun Hyundai Service Centre', branchName: 'Kondapur', brandNames: [], multibrand: true,
  address: null, city: null, state: null, pinCode: null, mainBranch: true, latitude: null, longitude: null, phone: null,
};
const SERVICES: CatalogService[] = [
  { id: 'svc-ac', name: 'AC Filter Replacement', description: null, price: 349, discountedPrice: 299, categoryId: 'c', categoryName: 'ESSENTIAL SERVICES' },
];
const VALUES: WizardValues = {
  ...initialWizardValues,
  vehicleId: 'v-1',
  odometer: '1200',
  requestType: 'custom',
  serviceIds: ['svc-ac'],
  centerId: 'branch-1',
  slotDate: '2026-11-30',
  slotStart: '09:30',
  slotEnd: '10:30',
  pickup: { text: 'Kondapur, Hyderabad', phone: '9999999999', lat: null, lng: null, placeId: null },
  drop: { sameAsPickup: false, confirmLater: true, text: '', phone: '9999999999' },
};
const input = (v: WizardValues = VALUES) => ({
  booking: buildServiceBooking(v, CENTRE),
  packages: (id: string) => buildPackageRows(id, v, SERVICES),
  logistics: (id: string) => buildLogisticsRows(id, v),
});
const FRESH: SubmitProgress = { bookingId: null, bookingNo: null, packagesDone: false, logisticsDone: false };
const fail500 = { status: 500, body: { message: 'boom' } };
const tables = () => bookingBackend.calls.map(c => `${c.table}:${c.status}`);

beforeEach(async () => {
  resetAppState();
  __resetSupabaseForTests();
  await getSupabase().auth.setSession(makeSession());
});

describe('bookingService.submit: the web\'s 3 inserts', () => {
  it('happy path: service_bookings → booking_packages → booking_logistics, in that order, with the web bodies', async () => {
    const progress: SubmitProgress[] = [];
    const r = await bookingService.submit(input(), FRESH, p => progress.push(p));
    expect(r).toEqual({ bookingId: BOOKING_ID, bookingNo: BOOKING_NO });
    expect(tables()).toEqual(['service_bookings:201', 'booking_packages:201', 'booking_logistics:201']);
    expect(bookingBackend.calls[0].body).toEqual(buildServiceBooking(VALUES, CENTRE));
    expect(bookingBackend.calls[1].body).toEqual([
      { booking_id: BOOKING_ID, item_type: ITEM_TYPE.service, package_id: null, package_name: 'AC Filter Replacement', price: 299, service_id: 'svc-ac' },
    ]);
    expect((bookingBackend.calls[2].body as { leg: string }[]).map(l => l.leg)).toEqual(['pickup', 'drop']);
    expect(progress.at(-1)).toEqual({ bookingId: BOOKING_ID, bookingNo: BOOKING_NO, packagesDone: true, logisticsDone: true });
  });

  it('a concern-only booking sends no booking_packages call; "self" sends no logistics call', async () => {
    const v: WizardValues = { ...VALUES, requestType: 'concern', concernText: 'Brakes squeak', logisticsMode: 'self' };
    await bookingService.submit(input(v), FRESH, () => undefined);
    expect(tables()).toEqual(['service_bookings:201']);
  });

  it('call 2 fails once → retried once → succeeds', async () => {
    bookingBackend.failPackages = [fail500];
    await bookingService.submit(input(), FRESH, () => undefined);
    expect(tables()).toEqual(['service_bookings:201', 'booking_packages:500', 'booking_packages:201', 'booking_logistics:201']);
  });

  it('call 2 fails twice → the booking is deleted (no orphan), progress reset, nothing else sent', async () => {
    bookingBackend.failPackages = [fail500, fail500];
    let progress = FRESH;
    const err = await bookingService.submit(input(), FRESH, p => (progress = p)).catch(e => e);
    expect(err).toBeInstanceOf(BookingRolledBackError);
    expect(err).toMatchObject({ failed: 'packages' });
    // No packages were inserted, so only the booking is deleted.
    expect(bookingBackend.deletes).toEqual([`service_bookings?id=eq.${BOOKING_ID}`]);
    expect(progress).toEqual(FRESH);
    expect(tables()).toEqual(['service_bookings:201', 'booking_packages:500', 'booking_packages:500']);
  });

  it('call 3 fails twice → its packages, then the booking, are deleted', async () => {
    bookingBackend.failLogistics = [fail500, fail500];
    let progress = FRESH;
    const err = await bookingService.submit(input(), FRESH, p => (progress = p)).catch(e => e);
    expect(err).toMatchObject({ name: 'BookingRolledBackError', failed: 'logistics' });
    expect(bookingBackend.deletes).toEqual([`booking_packages?booking_id=eq.${BOOKING_ID}`, `service_bookings?id=eq.${BOOKING_ID}`]);
    expect(progress).toEqual(FRESH);
  });

  it('the server does not confirm the delete (RLS: 0 rows) → PartialBookingError, still resumable, packages re-sent if they were removed', async () => {
    bookingBackend.deleteAllowed = false;
    bookingBackend.failLogistics = [fail500, fail500];
    let progress = FRESH;
    const err = await bookingService.submit(input(), FRESH, p => (progress = p)).catch(e => e);
    expect(err).toBeInstanceOf(PartialBookingError);
    expect(progress).toMatchObject({ bookingId: BOOKING_ID, packagesDone: true, logisticsDone: false });
  });

  it('call 2 fails twice and the delete is refused → PartialBookingError with the booking number; a retry never creates a second booking', async () => {
    bookingBackend.deleteAllowed = false;
    bookingBackend.failPackages = [fail500, fail500];
    let progress = FRESH;
    const err = await bookingService.submit(input(), FRESH, p => (progress = p)).catch(e => e);
    expect(err).toBeInstanceOf(PartialBookingError);
    expect(err).toMatchObject({ bookingNo: BOOKING_NO, failed: 'packages' });
    expect(progress).toEqual({ bookingId: BOOKING_ID, bookingNo: BOOKING_NO, packagesDone: false, logisticsDone: false });
    // Retry with the stored progress: only the failed call (and what follows) is sent.
    bookingBackend.calls = [];
    await bookingService.submit(input(), progress, p => (progress = p));
    expect(tables()).toEqual(['booking_packages:201', 'booking_logistics:201']);
    expect(bookingBackend.inserts.bookings).toBe(1);
  });

  it('call 3 fails twice, delete refused → partial (logistics); the retry sends only booking_logistics', async () => {
    bookingBackend.deleteAllowed = false;
    bookingBackend.failLogistics = [fail500, fail500];
    let progress = FRESH;
    const err = await bookingService.submit(input(), FRESH, p => (progress = p)).catch(e => e);
    expect(err).toMatchObject({ failed: 'logistics', bookingNo: BOOKING_NO });
    expect(progress.packagesDone).toBe(true);
    bookingBackend.calls = [];
    await bookingService.submit(input(), progress, () => undefined);
    expect(tables()).toEqual(['booking_logistics:201']);
  });

  it('call 1 fails → a plain error, nothing else is sent', async () => {
    bookingBackend.failBooking = [{ status: 403, body: { code: '42501', message: 'new row violates row-level security policy' } }];
    await expect(bookingService.submit(input(), FRESH, () => undefined)).rejects.toMatchObject({ code: '42501' });
    expect(tables()).toEqual(['service_bookings:403']);
  });
});

describe('useSubmitBooking', () => {
  const render = () =>
    renderHook(() => useSubmitBooking({ services: SERVICES }), { wrapper: ({ children }) => <Providers>{children}</Providers> });

  beforeEach(() => useBookingWizardStore.setState(VALUES));

  it('a double tap submits once', async () => {
    const { result } = await render();
    let a: unknown;
    let b: unknown;
    await act(async () => {
      [a, b] = await Promise.all([result.current.submit(CENTRE), result.current.submit(CENTRE)]);
    });
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(bookingBackend.inserts.bookings).toBe(1);
  });

  it('call 2 keeps failing and the booking is undone → "nothing was booked", progress cleared; the next submit starts over', async () => {
    bookingBackend.failPackages = [fail500, fail500];
    const { result } = await render();
    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.submit(CENTRE);
    });
    expect(outcome).toEqual({ status: 'error', message: strings.bookService.rolledBack });
    expect(useBookingWizardStore.getState().submission).toEqual(FRESH);
    await act(async () => {
      outcome = await result.current.submit(CENTRE);
    });
    expect(outcome).toMatchObject({ status: 'success', bookingNo: BOOKING_NO });
    expect(bookingBackend.inserts.bookings).toBe(2);
  });

  it('partial failure (undo refused): the support message with the booking number; progress kept in the wizard store', async () => {
    bookingBackend.deleteAllowed = false;
    bookingBackend.failPackages = [fail500, fail500];
    const { result } = await render();
    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.submit(CENTRE);
    });
    expect(outcome).toEqual({ status: 'partial', bookingNo: BOOKING_NO, message: strings.bookService.partialFailure(BOOKING_NO) });
    expect(strings.bookService.partialFailure(BOOKING_NO)).toBe(
      "We couldn't finish your booking. Please contact support with booking number BK-71390C91.",
    );
    expect(useBookingWizardStore.getState().submission).toMatchObject({ bookingId: BOOKING_ID, packagesDone: false });
    await act(async () => {
      outcome = await result.current.submit(CENTRE);
    });
    expect(outcome).toMatchObject({ status: 'success', bookingNo: BOOKING_NO });
    expect(bookingBackend.inserts.bookings).toBe(1);
  });

  it('errors are mapped: 42501 → permission, 23xxx → "isn\'t valid", network → the network message', async () => {
    const { result } = await render();
    const cases: [object, string][] = [
      [{ status: 403, body: { code: '42501', message: 'denied' } }, strings.errors.notAllowed],
      [{ status: 400, body: { code: '23502', message: 'null value in column "vbranch_id"' } }, strings.errors.bookingInvalid],
    ];
    for (const [f, message] of cases) {
      bookingBackend.failBooking = [f as { status: number; body: object }];
      let outcome: unknown;
      await act(async () => {
        outcome = await result.current.submit(CENTRE);
      });
      expect(outcome).toEqual({ status: 'error', message });
    }
    expect(strings.errors.bookingInvalid).toBe("Something in your booking isn't valid. Please check and try again.");
    server.use(http.post(urls.table('service_bookings'), () => HttpResponse.error()));
    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.submit(CENTRE);
    });
    expect(outcome).toEqual({ status: 'error', message: strings.errors.network });
  });
});
