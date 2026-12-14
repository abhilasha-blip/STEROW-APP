/**
 * ONE authenticated call each to the public document OCR for RC, Insurance, Pollution and FASTag (may be
 * billed per call), approved separately:
 *
 *   npx tsx scripts/probe-ocr-documents.ts --yes --images <dir with rc.png insurance.png pollution.png fastag.png>
 *
 * Signs in with the fixed test login only (9999999999) and sends each clearly marked DUMMY / SAMPLE image
 * (generated, never a real document; NOT committed) as a PNG data URL to POST APP/ocr/document
 * { table, image } exactly once, in that order. No retry: an error (HTTP status not 2xx, or a failed
 * request) ends that type; the next type still gets its one call. A failed sign-in sends nothing.
 *
 * Saves docs/api/examples/ocr.documents.probe.json: status, timing and the REDACTED raw response
 * (every key and its type; string values masked to their format: letters → A/a, digits → 9, separators
 * kept; error code / message kept). No token, no image.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ENDPOINTS } from '../src/api/endpoints';

const ROOT = path.resolve(__dirname, '..');
const env = Object.fromEntries(
  fs
    .readFileSync(path.join(ROOT, '.env.development'), 'utf8')
    .split('\n')
    .map(l => l.match(/^\s*([\w.]+)\s*=\s*['"]?(.*?)['"]?\s*$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map(m => [m[1], m[2]]),
);
if (!process.argv.includes('--yes')) {
  throw new Error('This makes up to four billable OCR calls: pass --yes once they are approved.');
}
if (env.TEST_PHONE !== '9999999999' || !env.TEST_OTP) {
  throw new Error('Only with the fixed test login (TEST_PHONE=9999999999).');
}
const imagesArg = process.argv.indexOf('--images');
const IMAGES = imagesArg > 0 ? process.argv[imagesArg + 1] : '';
if (!IMAGES) {
  throw new Error('--images <dir> is required (the generated DUMMY images).');
}
const OUT = path.join(ROOT, 'docs/api/examples/ocr.documents.probe.json');
const { REST } = ENDPOINTS.SUPABASE;
const TYPES = [
  { type: 'rc', table: REST.VDOCS_RC },
  { type: 'insurance', table: REST.VDOCS_INSURANCE },
  { type: 'pollution', table: REST.VDOCS_POLLUTION },
  { type: 'fastag', table: REST.VDOCS_FASTAG },
] as const;

async function postApp(p: string, body: unknown, token?: string) {
  const started = Date.now();
  const res = await fetch(`${env.APP_API_BASE_URL}${p}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json: unknown = text;
  try {
    json = JSON.parse(text);
  } catch {
    // keep the text
  }
  return { status: res.status, ms: Date.now() - started, json: json as { data?: Record<string, unknown> } };
}

const mask = (s: string) => s.replace(/[A-Z]/g, 'A').replace(/[a-z]/g, 'a').replace(/[0-9]/g, '9');

/** Keys and types kept; string values masked to their format; error code / message kept. */
function redact(v: unknown, key = ''): unknown {
  if (Array.isArray(v)) {
    return v.map(x => redact(x));
  }
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, redact(x, k)]));
  }
  if (key === 'code' || key === 'message' || /confidence/i.test(key)) {
    return v;
  }
  if (typeof v === 'string') {
    return v === '' ? '' : `string: ${mask(v)}`;
  }
  return v === null ? null : typeof v;
}

async function main() {
  const req = await postApp(ENDPOINTS.APP.AUTH.OTP_REQUEST, { phone: env.TEST_PHONE, purpose: 'signin' });
  const ver = await postApp(ENDPOINTS.APP.AUTH.OTP_VERIFY, { requestId: req.json.data?.requestId, otp: env.TEST_OTP, purpose: 'signin' });
  const token = ver.json.data?.access_token;
  // The sign-in's outcome: status and the server's error code / message only (no OTP, no request id, no token).
  const step = (r: { status: number; json: unknown }) => ({ status: r.status, error: (r.json as { error?: unknown })?.error ?? null });
  console.log(`sign-in: ${JSON.stringify({ otpRequest: step(req), otpVerify: step(ver), signedIn: typeof token === 'string' })}`);
  if (typeof token !== 'string') {
    // No OCR call is made. Report both steps' status and the server's error code / message (no OTP, no token).
    const err = (r: { status: number; json: unknown }) => ({ status: r.status, error: (r.json as { error?: unknown })?.error ?? null });
    throw new Error(`sign-in failed, no OCR sent: ${JSON.stringify({ otpRequest: err(req), otpVerify: err(ver) })}`);
  }
  const results: Record<string, unknown>[] = [];
  const failed: string[] = [];
  for (const { type, table } of TYPES) {
    const file = path.join(IMAGES, `${type}.png`);
    const bytes = fs.readFileSync(file);
    const image = `data:image/png;base64,${bytes.toString('base64')}`;
    let entry: Record<string, unknown>;
    try {
      // The one call for this type. No retry.
      const r = await postApp(ENDPOINTS.APP.OCR.DOCUMENT, { table, image }, token);
      entry = { type, table, status: r.status, ms: r.ms, response: redact(r.json) };
      if (r.status < 200 || r.status >= 300) {
        failed.push(type);
      }
    } catch (e) {
      entry = { type, table, status: 'request failed', error: String(e) };
      failed.push(type);
    }
    entry.request = {
      method: 'POST',
      path: `/api/public/v1${ENDPOINTS.APP.OCR.DOCUMENT}`,
      auth: 'Bearer <test account access token>',
      body: { table, image: `data:image/png;base64,<${bytes.length} bytes: generated DUMMY ${type} image, not committed>` },
    };
    results.push(entry);
    console.log(JSON.stringify(entry, null, 2));
  }
  const out = { probedAt: new Date().toISOString(), failed, results };
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
}

main().catch(e => {
  console.error(String(e));
  process.exit(1);
});
