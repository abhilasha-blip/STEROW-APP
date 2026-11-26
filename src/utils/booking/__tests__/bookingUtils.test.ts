import { haversineKm, distanceKm, formatDistance } from '@/utils/booking/haversine';
import { formatKm, odometerError, parseOdometer, validateOdometer } from '@/utils/booking/odometer';
import { effectivePrice, formatRupees, totalPrice } from '@/utils/booking/price';
import { categoryLabel, statusLabel, titleCase } from '@/utils/booking/status';
import { searchCentres, sortCentres, servesMake } from '@/utils/booking/centres';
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
    ['At service center', 'At service center'],
    ['estimate-sent', 'Estimate sent'],
    ['on_hold_parts', 'On Hold Parts'],
    ['', ''],
  ])('%s → %s (unknown values title-cased, never a crash)', (raw, label) => {
    expect(statusLabel(raw)).toBe(label);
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
    expect(sortCentres(all, 'best', null, null).map(v => v.centre.branchId)).toEqual(['kun', 'bosch', 'mg']);
  });
  it('Name: A–Z', () => {
    expect(sortCentres(all, 'name', null, null).map(v => v.centre.branchId)).toEqual(['bosch', 'kun', 'mg']);
  });
  it('Nearest: by km, no coordinates last; without a location it is Best Match', () => {
    const me = { latitude: 17.4486, longitude: 78.3908 };
    const views = sortCentres(all, 'nearest', me, null);
    expect(views.map(v => v.centre.branchId)).toEqual(['bosch', 'kun', 'mg']);
    expect(views[2].distanceKm).toBeNull();
    expect(sortCentres(all, 'nearest', null, null).map(v => v.centre.branchId)).toEqual(['kun', 'bosch', 'mg']);
  });
  it('centres for another make stay but go last (any sort)', () => {
    expect(servesMake(mg, 'Hyundai')).toBe(false);
    expect(servesMake(bosch, 'Hyundai')).toBe(true);
    expect(servesMake(kun, 'hyundai')).toBe(true);
    expect(servesMake(mg, null)).toBe(true);
    expect(sortCentres(all, 'name', null, 'MG').map(v => v.centre.branchId)).toEqual(['bosch', 'mg', 'kun']);
  });
});
