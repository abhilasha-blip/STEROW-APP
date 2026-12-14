import { buildBookingDetailFixture } from '@/mocks/bookingDetailMock';
import type { BookingEstimation } from '@/types/bookingDetail';
import { estimateDraftReducer, estimateTotals, initialEstimateDraft, type EstimateDraft, type EstimateDraftAction } from '../estimateDraft';

const NOW = new Date('2026-12-14T04:30:00Z');
const estimate = buildBookingDetailFixture('estimateSent', 'b', NOW).estimation as BookingEstimation;
const run = (...actions: EstimateDraftAction[]): EstimateDraft => actions.reduce(estimateDraftReducer, initialEstimateDraft(estimate));
const ids = (d: EstimateDraft) => d.lines.map(l => l.id);
const totals = (d: EstimateDraft) => estimateTotals(d.lines, estimate.taxRatePercent);

describe('estimate draft (design 10)', () => {
  it('the fixture: 7 lines, 2 saved for later; recomputed totals equal the stored ₹7,300 + ₹1,314 = ₹8,614', () => {
    const d = initialEstimateDraft(estimate);
    expect(d.lines).toHaveLength(7);
    expect(d.saved.map(l => l.name)).toEqual(['Wheel Alignment & Balancing', 'Battery Health Check']);
    expect(d.edited).toBe(false);
    expect(totals(d)).toEqual({ subtotal: 7300, taxAmount: 1314, totalAmount: 8614 });
    expect(totals(d)).toEqual({ subtotal: estimate.subtotal, taxAmount: estimate.taxAmount, totalAmount: estimate.totalAmount });
  });

  it('save: the line leaves the table for Saved for Later; totals drop by it (+18% tax)', () => {
    const d = run({ type: 'save', id: 'e-p1' }); // Engine Oil ₹1,800
    expect(ids(d)).not.toContain('e-p1');
    expect(d.saved.map(l => l.id)).toEqual(['e-wheel', 'e-battery', 'e-p1']);
    expect(d.edited).toBe(true);
    expect(totals(d)).toEqual({ subtotal: 5500, taxAmount: 990, totalAmount: 6490 });
  });

  it('remove: the line is gone (not saved); totals recompute', () => {
    const d = run({ type: 'remove', id: 'e-parts' }); // Spare Parts ₹2,750
    expect(ids(d)).not.toContain('e-parts');
    expect(d.saved).toHaveLength(2);
    expect(totals(d)).toEqual({ subtotal: 4550, taxAmount: 819, totalAmount: 5369 });
  });

  it('add back: a saved service returns above Labour / Spare Parts; totals include it', () => {
    const d = run({ type: 'restore', id: 'e-wheel' }); // ₹1,600
    expect(ids(d)).toEqual(['e-p1', 'e-p2', 'e-p3', 'e-p4', 'e-p5', 'e-wheel', 'e-labour', 'e-parts']);
    expect(d.saved.map(l => l.id)).toEqual(['e-battery']);
    expect(totals(d)).toEqual({ subtotal: 8900, taxAmount: 1602, totalAmount: 10502 });
  });

  it('save then add back returns to the same totals', () => {
    const d = run({ type: 'save', id: 'e-p3' }, { type: 'restore', id: 'e-p3' });
    expect(totals(d)).toEqual({ subtotal: 7300, taxAmount: 1314, totalAmount: 8614 });
  });

  it('empty table: every line saved or removed → ₹0 everywhere', () => {
    const d = run(...estimate.lines.map((l, i): EstimateDraftAction => ({ type: i % 2 ? 'remove' : 'save', id: l.id })));
    expect(d.lines).toEqual([]);
    expect(totals(d)).toEqual({ subtotal: 0, taxAmount: 0, totalAmount: 0 });
    expect(d.saved).toHaveLength(2 + 4);
  });

  it('tax rounds to the rupee', () => {
    expect(estimateTotals([{ id: 'x', name: 'x', amount: 333, kind: 'service' }], 18)).toEqual({ subtotal: 333, taxAmount: 60, totalAmount: 393 });
  });

  it('unknown ids change nothing; reset starts over', () => {
    const start = initialEstimateDraft(estimate);
    expect(estimateDraftReducer(start, { type: 'save', id: 'nope' })).toBe(start);
    expect(estimateDraftReducer(start, { type: 'restore', id: 'e-p1' })).toBe(start);
    const edited = run({ type: 'remove', id: 'e-p1' });
    expect(estimateDraftReducer(edited, { type: 'reset', estimation: estimate })).toEqual(start);
    expect(initialEstimateDraft(null)).toEqual({ lines: [], saved: [], edited: false });
  });
});
