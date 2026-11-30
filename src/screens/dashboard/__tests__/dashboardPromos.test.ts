import { DASHBOARD_PROMOS, visiblePromos } from '../dashboardPromos';

describe('dashboard promos config', () => {
  it('three slides in order; only the Advanced Service headline carries a price', () => {
    expect(DASHBOARD_PROMOS.map(p => p.id)).toEqual(['advanced-service', 'refer-earn', 'basic-service']);
    expect(DASHBOARD_PROMOS[0].headline).toBe('8 checks at ₹2,799, down from ₹3,192');
    expect(DASHBOARD_PROMOS.filter(p => p.headline.includes('₹'))).toHaveLength(1);
  });

  it('service slides follow the Book Service tile; Refer & Earn is always available', () => {
    expect(visiblePromos(DASHBOARD_PROMOS, { canBookService: true })).toHaveLength(3);
    expect(visiblePromos(DASHBOARD_PROMOS, { canBookService: false }).map(p => p.id)).toEqual(['refer-earn']);
  });
});
