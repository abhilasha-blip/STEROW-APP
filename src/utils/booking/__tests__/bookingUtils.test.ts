import { haversineKm, distanceKm, formatDistance } from '@/utils/booking/haversine';
import { formatKm, odometerError, parseOdometer, validateOdometer } from '@/utils/booking/odometer';
import { effectivePrice, formatRupees, totalPrice } from '@/utils/booking/price';
import { BOOKING_STATUSES, BOOKING_STATUS_LABELS } from '@/constants/bookingEnums';
import { categoryLabel, estimateItemStatusLabel, statusLabel, titleCase } from '@/utils/booking/status';
import { matchesBookingSearch } from '@/utils/booking/search';
import { istDateTime } from '@/utils/booking/time';
import type { BookingListItem } from '@/services/bookingTypes';
import { centreName, searchCentres, sortCentres } from '@/utils/booking/centres';
import type { BookingCentre } from '@/services/bookingTypes';

describe('haversine', () => {
  it('known distances', () => {
    // One degree of latitude along a meridian = 6371 km × π / 180.
    expect(haversineKm({ latitude: 17, longitude: 78.4 }, { latitude: 18, longitude: 78.4 })).toBeCloseTo(111.195, 2);
    // One degree of longitude on the equator: the same.
    expect(haversineKm({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 })).toBeCloseTo(111.195, 2);
    expect(haversineKm({ latitude: 17.4, longitude: 78.4 }, { latitude: 17.4, longitude: 78.4 })).toBe(0);
  });
  it('no coordinates or no location → null → "—"', () => {
    expect(distanceKm(null, { latitude: 1, longitude: 1 })).toBeNull();
    expect(distanceKm({ latitude: 1, longitude: 1 }, { latitude: null, longitude: null })).toBeNull();
    expect(formatDistance(null)).toBe('—');
    expect(formatDistance(3.24)).toBe('3.2 km');
    expect(formatDistance(23.6)).toBe('24 km');
  });
});

describe('price', () => {
  const basic = { price: 1599, discountedPrice: null };
  const adv = { price: 3192, discountedPrice: 2799 };
  it('discounted ?? price; total of the selection', () => {
    expect(effectivePrice(basic)).toBe(1599);
    expect(effectivePrice(adv)).toBe(2799);
    expect(totalPrice([basic, adv])).toBe(4398);
    expect(totalPrice([])).toBe(0);
  });
  it('₹ with Indian grouping', () => {
    expect(formatRupees(2799)).toBe('₹2,799');
    expect(formatRupees(1234567)).toBe('₹12,34,567');
    expect(formatRupees(299)).toBe('₹299');
    expect(formatRupees(99.5)).toBe('₹99.50');
  });
});

describe('odometer', () => {
  it('the web message, with thousands separators', () => {
    expect(odometerError(1000)).toBe('Enter a whole reading of at least 1,000 km.');
    expect(formatKm(1234567)).toBe('1,234,567');
  });
  it.each([
    ['', 1000, false],
    ['999', 1000, false],
    ['1000', 1000, true],
    ['1,200', 1000, true],
    ['1200.5', 1000, false],
    ['-5', 0, false],
    ['abc', 0, false],
    ['0', null, true],
  ])('"%s" with previous %s → valid %s', (text, previous, ok) => {
    expect(validateOdometer(text, previous) === null).toBe(ok);
  });
  it('parses the reading', () => {
    expect(parseOdometer('1,200')).toBe(1200);
  });
});

describe('status / labels', () => {
  it.each([
    ['requested', 'Requested'],
    ['REQUESTED', 'Requested'],
    ['picked_up', 'Picked up'],
    ['at_center', 'At service center'], // ENDPOINTS.md's value (was keyed at_service_center)
    ['AT_CENTER', 'At service center'],
    ['estimate-sent', 'Estimate sent'],
    ['on_hold_parts', 'On Hold Parts'],
    ['', ''],
  ])('%s → %s (unknown values title-cased, never a crash)', (raw, label) => {
    expect(statusLabel(raw)).toBe(label);
  });
  it('every ENDPOINTS.md status has a web label, in the web filter order', () => {
    expect(BOOKING_STATUSES.map(v => statusLabel(v))).toEqual([
      'Requested', 'Accepted', 'Rejected', 'Picked up', 'At service center', 'Estimate sent', 'Estimate approved',
      'Estimate rejected', 'In service', 'Service completed', 'Invoiced', 'Paid', 'Out for delivery', 'Delivered', 'Cancelled',
    ]);
    expect(Object.keys(BOOKING_STATUS_LABELS)).toEqual([...BOOKING_STATUSES]);
  });
  it('estimate item statuses → Service progress labels', () => {
    expect(['todo', 'in_progress', 'on_hold', 'done', 'to_be_discussed', 'waiting_parts', null].map(estimateItemStatusLabel)).toEqual([
      'Todo', 'In progress', 'On hold', 'Done', 'To be discussed', 'Waiting Parts', '',
    ]);
  });
  it('categories title-cased; "INTERIROR" shown as "Interior"', () => {
    expect(categoryLabel('ESSENTIAL SERVICES')).toBe('Essential Services');
    expect(categoryLabel('INTERIROR')).toBe('Interior');
    expect(categoryLabel(null)).toBe('');
    expect(titleCase('LONG RIDE SERVICES')).toBe('Long Ride Services');
  });
});

describe('centres: search and sort', () => {
  const c = (over: Partial<BookingCentre>): BookingCentre => ({
    branchId: 'b',
    vendorId: 'v',
    vendorName: 'Centre',
    branchName: 'Branch',
    brandNames: [],
    multibrand: true,
    address: null,
    city: null,
    state: null,
    pinCode: null,
    mainBranch: false,
    latitude: null,
    longitude: null,
    phone: null,
    ...over,
  });
  const kun = c({ branchId: 'kun', vendorName: 'Kun Hyundai', branchName: 'Kondapur', brandNames: ['Hyundai'], multibrand: false, mainBranch: true, pinCode: '500084', latitude: 17.47, longitude: 78.36 });
  const bosch = c({ branchId: 'bosch', vendorName: 'Bosch Car Service', branchName: 'Madhapur', city: 'Hyderabad', latitude: 17.448, longitude: 78.391 });
  const mg = c({ branchId: 'mg', vendorName: 'MG Service', branchName: 'Gachibowli', brandNames: ['MG'], multibrand: false, address: 'Survey 112' });
  const all = [mg, bosch, kun];

  it('search: name, branch, address, city, pincode; case-insensitive', () => {
    expect(searchCentres(all, 'BOSCH').map(x => x.branchId)).toEqual(['bosch']);
    expect(searchCentres(all, 'kondapur').map(x => x.branchId)).toEqual(['kun']);
    expect(searchCentres(all, '500084').map(x => x.branchId)).toEqual(['kun']);
    expect(searchCentres(all, 'survey').map(x => x.branchId)).toEqual(['mg']);
    expect(searchCentres(all, 'hyderabad').map(x => x.branchId)).toEqual(['bosch']);
    expect(searchCentres(all, '  ')).toHaveLength(3);
    expect(searchCentres(all, 'nowhere')).toEqual([]);
  });

  it('Best Match: head office first, then name', () => {
    expect(sortCentres(all, 'best', null).map(v => v.centre.branchId)).toEqual(['kun', 'bosch', 'mg']);
  });
  it('Name: A–Z', () => {
    expect(sortCentres(all, 'name', null).map(v => v.centre.branchId)).toEqual(['bosch', 'kun', 'mg']);
  });
  it('Nearest: by km, no coordinates last; without a location it is Best Match', () => {
    const me = { latitude: 17.4486, longitude: 78.3908 };
    const views = sortCentres(all, 'nearest', me);
    expect(views.map(v => v.centre.branchId)).toEqual(['bosch', 'kun', 'mg']);
    expect(views[2].distanceKm).toBeNull();
    expect(sortCentres(all, 'nearest', null).map(v => v.centre.branchId)).toEqual(['kun', 'bosch', 'mg']);
  });
  it('never ordered or filtered by car brand: every centre, same order whatever the vehicle', () => {
    expect(sortCentres(all, 'name', null).map(v => v.centre.branchId)).toEqual(['bosch', 'kun', 'mg']);
  });
  it('card name: the centre name only (no branch suffix)', () => {
    expect(centreName(bosch)).toBe('Bosch Car Service');
    expect(centreName({ ...bosch, vendorName: '' })).toBe('Madhapur');
  });

});

describe('My Bookings search', () => {
  const item: BookingListItem = {
    id: 'b1', bookingNo: 'BK-9327B3C8', status: 'requested', vehicleId: 'v1', vehicleNumber: 'TS 09 EV 2345', vehicleLabel: 'MG ZS EV',
    centreName: 'Kun Hyundai', branchName: 'Kondapur', branchAddress: null, slotDate: null, slotStart: null, slotEnd: null, createdAt: '',
  };
  it.each([['', true], ['  ', true], ['bk-9327', true], ['ts09ev', true], ['zs ev', true], ['hyundai', true], ['KONDA', true], ['Gachibowli', false], ['requested', false]])(
    '"%s" → %s',
    (q, ok) => expect(matchesBookingSearch(item, q)).toBe(ok),
  );
  it('missing labels never match (no crash)', () => {
    expect(matchesBookingSearch({ ...item, vehicleNumber: null, vehicleLabel: null, centreName: null, branchName: null }, 'ts09')).toBe(false);
  });
});

describe('istDateTime', () => {
  it('shows Asia/Kolkata wall time', () => {
    expect(istDateTime('2026-12-01T06:00:58Z')).toBe('01 Dec 2026, 11:30 AM');
    expect(istDateTime('2026-11-30T20:00:00+00:00')).toBe('01 Dec 2026, 1:30 AM'); // next day in IST
    expect(istDateTime('nonsense')).toBe('');
  });
});
