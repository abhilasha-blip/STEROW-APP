import React, { type ReactElement } from 'react';
import { renderHook } from '@testing-library/react-native';
import { queryClient } from '@/api/queryClient';
import { __setBookingDetailPreview, __setBookingDetailScenario, bookingDetailPreview } from '@/config/bookingDetail';
import { queryKeys } from '@/hooks/api/queryKeys';
import { BOOKING_DETAIL_SCENARIOS, buildBookingDetailFixture, istAt } from '@/mocks/bookingDetailMock';
import type { BookingPage } from '@/services/bookingTypes';
import { Providers } from '../../../../test/render';
import { TEST_UID, resetSeeds, seed, signInTestUser } from '../../../../test/renderScreen';
import { realBookingSections, useBookingDetailSections } from '../useBookingDetailSections';

const NOW = new Date('2026-12-14T04:30:00Z');
const wrapper = ({ children }: { children: ReactElement }) => <Providers>{children}</Providers>;
const run = (id = 'b-1') => renderHook(() => useBookingDetailSections(id, NOW), { wrapper });

beforeEach(signInTestUser);
afterEach(() => {
  __setBookingDetailScenario(null);
  resetSeeds([]);
});

describe('useBookingDetailSections (preview)', () => {
  it('returns the scenario fixture; sections the status does not show are null', async () => {
    __setBookingDetailScenario('requested');
    const { result } = await run();
    const d = result.current.data!;
    expect(result.current.isPreview).toBe(true);
    expect(d.header).toMatchObject({ bookingId: 'b-1', bookingNo: 'LD-1028', status: 'requested', odometerKm: 40258 });
    expect(d.services?.canEditServices).toBe(true);
    expect(d.estimation).toBeNull();
    expect(d.inspections).toBeNull();
    expect(d.invoice).toBeNull();
    expect(d.logs).toEqual([]);
    expect(d.visibility.estimations).toBe('empty');
  });

  it('completed: every section has content', async () => {
    __setBookingDetailScenario('completed');
    const d = (await run()).result.current.data!;
    expect(Object.values(d.visibility).every(v => v === 'content')).toBe(true);
    expect(d.invoice?.paymentStatus).toBe('paid');
    expect(d.logs?.map(l => l.title)[0]).toBe('Invoice Paid');
  });

  it('header: the booking My Bookings already loaded (cache only); the scenario, not its status, drives the sections', async () => {
    __setBookingDetailScenario('completed');
    const page: BookingPage = {
      items: [
        {
          id: 'b-1',
          bookingNo: 'BK-71390C91',
          status: 'requested',
          vehicleId: 'v1',
          vehicleNumber: 'TS09AB1234',
          vehicleLabel: 'Hyundai Creta',
          centreName: null,
          branchName: null,
          branchAddress: null,
          slotDate: null,
          slotStart: null,
          slotEnd: null,
          createdAt: '2026-12-01T06:00:00Z',
        },
      ],
      hasMore: false,
      total: 1,
    };
    seed(queryKeys.myBookingsList(TEST_UID, null), { pages: [page], pageParams: [0] });
    const fetchSpy = jest.spyOn(queryClient, 'fetchQuery');
    const d = (await run()).result.current.data!;
    expect(d.header).toMatchObject({ bookingNo: 'BK-71390C91', status: 'requested', vehicleName: 'Hyundai Creta', registrationNumber: 'TS09AB1234', odometerKm: null });
    expect(d.services?.canEditServices).toBe(true);
    // A Requested booking still previews the whole 'completed' scenario (invoice included).
    expect(d.invoice).not.toBeNull();
    expect(Object.values(d.visibility).every(v => v === 'content')).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('a booking that is not cached keeps the fixture header', async () => {
    __setBookingDetailScenario('inService');
    const d = (await run('unknown')).result.current.data!;
    expect(d.header.bookingNo).toBe('LD-1028');
  });
});

describe('outside the preview', () => {
  const g = globalThis as unknown as { __DEV__: boolean };
  const dev = g.__DEV__;
  afterEach(() => {
    g.__DEV__ = dev;
    __setBookingDetailPreview(null);
  });

  it('a release build is never in preview, even with the override on', () => {
    expect(bookingDetailPreview()).toBe(true); // jest runs as a debug build
    g.__DEV__ = false;
    __setBookingDetailPreview(true);
    expect(bookingDetailPreview()).toBe(false);
  });

  it('realBookingSections: header + Overview from the booking (pickup leg → driver, technician from staff); the rest empty', () => {
    const item = {
      id: 'b-1', bookingNo: 'BK-1', status: 'in_service', vehicleId: 'v', vehicleNumber: 'TS09AB1234', vehicleLabel: 'Hyundai Creta',
      centreName: null, branchName: 'Kondapur', branchAddress: null, slotDate: '2026-12-15', slotStart: '09:30', slotEnd: '10:30', createdAt: '2026-12-01T06:00:00Z',
      legs: [{ leg: 'pickup', confirmLater: false, addressText: 'x', contactPhone: null, status: null }],
      staff: [{ role: 'Senior Technician', name: 'Asha', phone: null }],
    };
    const d = realBookingSections(item as unknown as Parameters<typeof realBookingSections>[0], 5000);
    expect(d.header).toMatchObject({ bookingNo: 'BK-1', vehicleName: 'Hyundai Creta', registrationNumber: 'TS09AB1234', odometerKm: 5000, imageUri: null });
    expect(d.overview).toEqual({ slotDate: '2026-12-15', slotStart: '09:30', slotEnd: '10:30', serviceCenterName: 'Kondapur', driverPickupArea: null, driverAssigned: true, technicianName: 'Asha' });
    expect([d.services, d.estimation, d.pickupDrop, d.inspections, d.track, d.gallery, d.invoice, d.logs]).toEqual(Array(8).fill(null));
    expect(Object.entries(d.visibility).filter(([, v]) => v === 'content').map(([k]) => k)).toEqual(['overview']);
  });

  it('a list item (no detail yet): no driver, no technician', () => {
    const item = {
      id: 'b-1', bookingNo: 'BK-1', status: 'requested', vehicleId: null, vehicleNumber: null, vehicleLabel: null,
      centreName: 'Centre', branchName: null, branchAddress: null, slotDate: null, slotStart: null, slotEnd: null, createdAt: '2026-12-01T06:00:00Z',
    };
    const d = realBookingSections(item, null);
    expect(d.overview).toMatchObject({ slotDate: '', serviceCenterName: 'Centre', driverAssigned: false, technicianName: null });
  });
});

describe('fixtures', () => {
  it.each(BOOKING_DETAIL_SCENARIOS)('%s: totals add up', scenario => {
    const f = buildBookingDetailFixture(scenario, 'b', NOW);
    if (f.estimation) {
      expect(f.estimation.lines.reduce((s, l) => s + l.amount, 0)).toBe(f.estimation.subtotal);
      expect(f.estimation.subtotal + f.estimation.taxAmount).toBe(f.estimation.totalAmount);
    }
    if (f.invoice) {
      expect(f.invoice.lines.reduce((s, l) => s + l.amount, 0)).toBe(f.invoice.subtotal);
      expect(f.invoice.subtotal + f.invoice.taxes).toBe(f.invoice.totalAmount);
    }
    const times = f.logs.map(l => Date.parse(l.at));
    expect(times).toEqual([...times].sort((a, b) => b - a)); // newest first
  });

  it('istAt: HH:MM Asia/Kolkata on a day relative to now', () => {
    expect(istAt(NOW, 0, '17:18')).toBe('2026-12-14T11:48:00.000Z');
    expect(istAt(NOW, -1, '20:12')).toBe('2026-12-13T14:42:00.000Z');
  });
});
