/**
 * PP-EXP-08 (docs/e2e-test-report.md): "expired" flips exactly at LOCAL midnight, in any timezone and on
 * DST-change days. Jest copies process.env, so setting TZ inside a test does nothing: this file re-runs
 * itself in a child Jest process per zone (PP_TZ_CHILD set), where the zone is real.
 */
import { getProfileCompletion } from '@/utils/profileCompletion';

type Proc = { env: Record<string, string | undefined>; execPath: string; cwd: () => string };
const proc = (globalThis as unknown as { process: Proc }).process;

// [zone, y, m (0-based), d, UTC offset at local noon that day: proves the zone really applied]
const CASES: [string, number, number, number, number][] = [
  ['Asia/Kolkata', 2026, 5, 15, -330],
  ['America/New_York', 2026, 2, 8, 240], // spring forward: a 23-hour day
  ['America/New_York', 2026, 10, 1, 300], // fall back: a 25-hour day
  ['Pacific/Auckland', 2026, 3, 5, -720], // NZ DST ends
  ['Etc/GMT+12', 2026, 0, 1, 720], // UTC−12
];

const USER = { fullName: 'A', email: 'a@b.co', avatarPath: 'p' };
const pct = (validUpto: string, today: Date) =>
  getProfileCompletion(USER, { dlNumber: 'X', documentPath: 'p', validUpto }, [{ documentExpiries: [null] }], today).percent;

const child = proc.env.PP_TZ_CHILD;

if (child) {
  it(`PP-EXP-08 [${child}] last second of the expiry day counts; the next local midnight does not`, () => {
    for (const [zone, y, m, d, offset] of CASES.filter(c => c[0] === child)) {
      expect([zone, new Date(y, m, d, 12).getTimezoneOffset()]).toEqual([zone, offset]);
      const expiry = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      expect(pct(expiry, new Date(y, m, d, 0, 0, 0))).toBe(100);
      expect(pct(expiry, new Date(y, m, d, 23, 59, 59))).toBe(100);
      expect(pct(expiry, new Date(y, m, d + 1, 0, 0, 0))).toBe(83);
      // A timestamp expiry is its calendar date, whatever the zone.
      expect(pct(`${expiry}T23:30:00Z`, new Date(y, m, d, 23, 59, 59))).toBe(100);
      expect(pct(`${expiry}T00:00:00+14:00`, new Date(y, m, d + 1, 0, 0, 1))).toBe(83);
    }
  });
} else {
  it('PP-EXP-08 timezones and DST: one child process per zone (IST, New York DST days, Auckland, UTC−12)', () => {
    const { spawnSync } = require('child_process');
    const jestBin = `${proc.cwd()}/node_modules/jest/bin/jest.js`;
    for (const zone of [...new Set(CASES.map(c => c[0]))]) {
      const r = spawnSync(proc.execPath, [jestBin, 'src/utils/__tests__/profileCompletion.timezones.test.ts', '--ci', '--silent'], {
        cwd: proc.cwd(),
        env: { ...proc.env, TZ: zone, PP_TZ_CHILD: zone },
        encoding: 'utf8',
      });
      expect([zone, r.status, r.status === 0 ? '' : String(r.stderr).slice(-1500)]).toEqual([zone, 0, '']);
    }
  }, 180_000);
}
