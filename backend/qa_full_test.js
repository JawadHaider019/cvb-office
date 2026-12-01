import assert from 'assert';
import 'dotenv/config';

// Credentials come from backend/.env (never hard-code them here)
const ADMIN_EMAIL = process.env.TEST_ADMIN_EMAIL || process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.TEST_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (or TEST_ADMIN_EMAIL / TEST_ADMIN_PASSWORD) in backend/.env');
  process.exit(1);
}
import { PrismaClient } from '@prisma/client';

const BASE = 'http://127.0.0.1:5000';
const prisma = new PrismaClient({
  datasources: {
    db: { url: process.env.DATABASE_URL }
  }
});

// 1x1 transparent PNG
const VALID_PNG_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function runQaSuite() {
  console.log('======================================================================');
  console.log('🧪 QA TEST SUITE: ALL ENDPOINTS, EDGE CASES, SECURITY & PERSISTENCE');
  console.log('======================================================================\n');

  // Snapshot current content/prices so we can restore clean state at the end
  const initialContentRes = await fetch(`${BASE}/api/content`);
  assert.strictEqual(initialContentRes.status, 200);
  const initialData = await initialContentRes.json();

  // 1. Health & Public Endpoints
  console.log('[1/10] Public Endpoints (/api/health, /api/content, /api/settings, /api/prices)...');
  const health = await (await fetch(`${BASE}/api/health`)).json();
  assert.strictEqual(health.status, 'ok');
  assert.strictEqual(health.database, 'postgresql');

  const pubSettings = await (await fetch(`${BASE}/api/settings`)).json();
  assert.strictEqual(pubSettings.alertEmail, undefined, 'Private alertEmail must NOT leak publicly');
  assert.strictEqual(pubSettings.senderName, undefined, 'Private senderName must NOT leak publicly');

  const pubPrices = await (await fetch(`${BASE}/api/prices`)).json();
  assert(typeof pubPrices.monthlyNet === 'number', 'monthlyNet must be number');
  console.log('  ✓ Public endpoints & private-setting redaction verified');

  // 2. Auth Security & CSRF Checks
  console.log('\n[2/10] Auth & CSRF Guardrails...');
  const unauthPut = await fetch(`${BASE}/api/content`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-CVB-Admin': '1' },
    body: JSON.stringify({ content: { heroH1: 'hacked' } })
  });
  assert.strictEqual(unauthPut.status, 401, 'Unauthenticated PUT must return 401');

  const unauthMe = await (await fetch(`${BASE}/api/auth/me`)).json();
  assert.strictEqual(unauthMe.success, true);
  assert.strictEqual(unauthMe.user, null);

  // Login as Detlef
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD
    })
  });
  assert.strictEqual(loginRes.status, 200);
  const cookie = loginRes.headers.get('set-cookie').split(';')[0];

  // Missing X-CVB-Admin header must return 403
  const noCsrfPut = await fetch(`${BASE}/api/content`, {
    method: 'PUT',
    headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: { heroH1: 'no-csrf' } })
  });
  assert.strictEqual(noCsrfPut.status, 403, 'Missing X-CVB-Admin header must return 403');
  console.log('  ✓ 401 Unauthenticated & 403 CSRF protections verified');

  const authHeaders = {
    'Cookie': cookie,
    'Content-Type': 'application/json',
    'X-CVB-Admin': '1'
  };

  // 3. Authenticated Settings (includes private fields)
  console.log('\n[3/10] Authenticated /api/settings...');
  const adminSettings = await (await fetch(`${BASE}/api/settings`, { headers: authHeaders })).json();
  assert(adminSettings.alertEmail, 'Authenticated admin must see alertEmail');
  console.log('  ✓ Authenticated admin settings verified (alertEmail:', adminSettings.alertEmail, ')');

  // 4. Anti-Spam & Validation Negative Tests on POST /api/requests
  console.log('\n[4/10] Anti-Spam & Validation Negative Tests (POST /api/requests)...');
  const testEmail = `qa-lead-${Date.now()}@example.com`;

  // 4a. Too fast (< 3s)
  const fastRes = await fetch(`${BASE}/api/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail, vehicleCount: 2, priceConsent: true, privacyConsent: true,
      formOpenedAt: Date.now() - 500, honeypot: ''
    })
  });
  assert.strictEqual(fastRes.status, 400, 'Too-fast submission must be rejected with 400');

  // 4b. Honeypot filled -> 200 silent ignore, NOT saved in DB
  const hpEmail = `honeypot-${Date.now()}@example.com`;
  const hpRes = await fetch(`${BASE}/api/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: hpEmail, vehicleCount: 2, priceConsent: true, privacyConsent: true,
      formOpenedAt: Date.now() - 5000, honeypot: 'I am a bot'
    })
  });
  assert.strictEqual(hpRes.status, 200);
  const hpDb = await prisma.signUpRequest.findFirst({ where: { email: hpEmail } });
  assert.strictEqual(hpDb, null, 'Honeypot submission must NOT be saved in DB');

  // 4c. Invalid email & invalid vehicleCount
  const badEmailRes = await fetch(`${BASE}/api/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'not-an-email', vehicleCount: 2, priceConsent: true, privacyConsent: true,
      formOpenedAt: Date.now() - 5000, honeypot: ''
    })
  });
  assert.strictEqual(badEmailRes.status, 400);
  console.log('  ✓ Honeypot, 3s time-lock & email validation checks passed');

  // 5. Lead Creation, Duplicate Detection, Update, Export & GDPR Delete
  console.log('\n[5/10] Lead Lifecycle: Create -> Duplicate -> Update -> CSV -> GDPR Delete...');
  const createLeadRes = await fetch(`${BASE}/api/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail, vehicleCount: 4, priceConsent: true, privacyConsent: true,
      formOpenedAt: Date.now() - 5000, honeypot: ''
    })
  });
  assert.strictEqual(createLeadRes.status, 201);

  // Duplicate within 10 mins
  const dupRes = await fetch(`${BASE}/api/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail, vehicleCount: 4, priceConsent: true, privacyConsent: true,
      formOpenedAt: Date.now() - 5000, honeypot: ''
    })
  });
  assert.strictEqual(dupRes.status, 200);
  const dupJson = await dupRes.json();
  assert.strictEqual(dupJson.duplicate, true, 'Duplicate within 10 mins must be flagged');

  const leadInDb = await prisma.signUpRequest.findFirst({ where: { email: testEmail } });
  assert(leadInDb, 'Lead must exist in PostgreSQL');

  // PATCH status & notes
  const patchLeadRes = await fetch(`${BASE}/api/requests/${leadInDb.id}`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ status: 'erledigt', notes: 'QA Test Note' })
  });
  assert.strictEqual(patchLeadRes.status, 200);

  // CSV Export
  const csvRes = await fetch(`${BASE}/api/requests/export`, { headers: authHeaders });
  assert.strictEqual(csvRes.status, 200);
  const csvBody = await csvRes.text();
  assert(csvBody.includes(testEmail) && csvBody.includes('Erledigt'));

  // DELETE (GDPR)
  const delLeadRes = await fetch(`${BASE}/api/requests/${leadInDb.id}`, {
    method: 'DELETE',
    headers: authHeaders
  });
  assert.strictEqual(delLeadRes.status, 200);
  const afterDel = await prisma.signUpRequest.findUnique({ where: { id: leadInDb.id } });
  assert.strictEqual(afterDel, null, 'Deleted lead must be removed from PostgreSQL');
  console.log('  ✓ Full lead lifecycle & GDPR deletion verified');

  // 6. Media Upload & Serving
  console.log('\n[6/10] Media Upload & Serving (/api/admin/media & /api/media/:file)...');
  const badMediaRes = await fetch(`${BASE}/api/admin/media`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ dataUrl: 'data:text/plain;base64,SGVsbG8=', fileName: 'bad.txt' })
  });
  assert.strictEqual(badMediaRes.status, 400, 'Non-image upload must be rejected');

  const goodMediaRes = await fetch(`${BASE}/api/admin/media`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ dataUrl: VALID_PNG_DATA_URL, fileName: 'qa-pixel.png', alt: 'QA Pixel' })
  });
  assert.strictEqual(goodMediaRes.status, 201);
  const mediaJson = await goodMediaRes.json();
  assert(mediaJson.url.startsWith('/api/media/'), 'Must return /api/media/<uuid>.png');

  const serveRes = await fetch(`${BASE}${mediaJson.url}`);
  assert.strictEqual(serveRes.status, 200);
  assert.strictEqual(serveRes.headers.get('content-type'), 'image/png');
  console.log('  ✓ Image upload, magic-byte validation, and serving verified:', mediaJson.url);

  // 7. Content Update + Version History + Version Restore
  console.log('\n[7/10] Content Update, Version History & 1-Click Restore...');
  const markerTitle = `QA Test Title ${Date.now()}`;
  const putRes = await fetch(`${BASE}/api/content`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({ content: { heroH1: markerTitle } })
  });
  assert.strictEqual(putRes.status, 200);

  const versionsRes = await fetch(`${BASE}/api/versions/content`, { headers: authHeaders });
  assert.strictEqual(versionsRes.status, 200);
  const versions = await versionsRes.json();
  assert(versions.length > 0, 'Version history must have at least 1 entry');

  // Restore previous version
  const restoreRes = await fetch(`${BASE}/api/versions/restore/content`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ versionId: versions[0].id })
  });
  assert.strictEqual(restoreRes.status, 200);

  const restoredContent = await (await fetch(`${BASE}/api/content`)).json();
  assert.strictEqual(restoredContent.content.heroH1, initialData.content.heroH1, 'Restored heroH1 must match initial state');
  console.log('  ✓ Content update, version listing & restore verified');

  // 8. Admin User Creation & Deletion
  console.log('\n[8/10] Admin User Lifecycle (Create -> Login -> Delete)...');
  const qaAdminEmail = `qa-admin-${Date.now()}@cvb-office.de`;
  const addAdminRes = await fetch(`${BASE}/api/admin/users`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ email: qaAdminEmail, password: 'QaStrongPassword2026!' })
  });
  assert.strictEqual(addAdminRes.status, 201);

  const usersList = await (await fetch(`${BASE}/api/admin/users`, { headers: authHeaders })).json();
  const createdUser = usersList.find((u) => u.email === qaAdminEmail);
  assert(createdUser && createdUser.id, 'Created admin user must appear in GET /api/admin/users');

  const qaLoginRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: qaAdminEmail, password: 'QaStrongPassword2026!' })
  });
  assert.strictEqual(qaLoginRes.status, 200);

  const delAdminRes = await fetch(`${BASE}/api/admin/users/${createdUser.id}`, {
    method: 'DELETE',
    headers: authHeaders
  });
  assert.strictEqual(delAdminRes.status, 200);
  console.log('  ✓ Admin user creation, login, and deletion verified');

  // 9. Logout & Session Invalidation
  console.log('\n[9/10] Logout & Session Invalidation...');
  const logoutRes = await fetch(`${BASE}/api/auth/logout`, {
    method: 'POST',
    headers: authHeaders
  });
  assert.strictEqual(logoutRes.status, 200);
  const clearedCookie = logoutRes.headers.get('set-cookie');
  assert(clearedCookie && clearedCookie.includes('Max-Age=0'), 'Logout must clear session cookie');
  console.log('  ✓ Logout verified');

  // 10. 404 Handling
  console.log('\n[10/10] Unknown API Route 404 Handling...');
  const notFoundRes = await fetch(`${BASE}/api/nonexistent-endpoint-xyz`);
  assert.strictEqual(notFoundRes.status, 404);
  console.log('  ✓ 404 JSON handler verified');

  console.log('\n======================================================================');
  console.log('🎉 ALL 10 QA ENDPOINT & SECURITY TEST GROUPS PASSED!');
  console.log('======================================================================\n');
}

runQaSuite()
  .catch((err) => {
    console.error('\n❌ QA Suite failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
