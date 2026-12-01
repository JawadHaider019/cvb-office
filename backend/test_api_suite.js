import assert from 'assert';
import 'dotenv/config';

// Credentials come from backend/.env (never hard-code them here)
const ADMIN_EMAIL = process.env.TEST_ADMIN_EMAIL || process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.TEST_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (or TEST_ADMIN_EMAIL / TEST_ADMIN_PASSWORD) in backend/.env');
  process.exit(1);
}

const BASE = 'http://127.0.0.1:5000';

async function runTests() {
  console.log('=== CVB-Office Industrial-Grade API Test Suite ===\n');

  // 1. Health check
  console.log('[1/9] Testing GET /api/health...');
  const healthRes = await fetch(`${BASE}/api/health`);
  assert.strictEqual(healthRes.status, 200);
  const health = await healthRes.json();
  console.log('  Status:', health.status, '| DB Mode:', health.database);
  assert.strictEqual(health.database, 'postgresql');
  console.log('  ✓ Health check passed (Connected to PostgreSQL)');

  // 2. Public Content fetch
  console.log('\n[2/9] Testing GET /api/content...');
  const contentRes = await fetch(`${BASE}/api/content`);
  assert.strictEqual(contentRes.status, 200);
  const contentData = await contentRes.json();
  assert(contentData.content, 'Content object must exist');
  assert(contentData.priceSettings, 'Price settings must exist');
  console.log('  Features count:', contentData.features?.length || 0);
  console.log('  Steps count:', contentData.steps?.length || 0);
  console.log('  Monthly net:', contentData.priceSettings.monthlyNet);
  console.log('  ✓ Public content endpoint passed');

  // 3. Admin Authentication Login
  console.log('\n[3/9] Testing POST /api/auth/login...');
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD
    })
  });
  assert.strictEqual(loginRes.status, 200);
  const cookieHeader = loginRes.headers.get('set-cookie');
  console.log('  Cookie received:', cookieHeader ? cookieHeader.split(';')[0] : 'None');
  const loginData = await loginRes.json();
  assert.strictEqual(loginData.success, true);
  console.log('  ✓ Admin login successful. User:', loginData.user.email);

  const authHeaders = {
    'Cookie': cookieHeader || '',
    'Content-Type': 'application/json',
    'X-CVB-Admin': '1'
  };

  // 4. Authenticated Session Verification
  console.log('\n[4/9] Testing GET /api/auth/me...');
  const meRes = await fetch(`${BASE}/api/auth/me`, { headers: authHeaders });
  assert.strictEqual(meRes.status, 200);
  const meData = await meRes.json();
  assert.strictEqual(meData.success, true);
  assert(meData.user, 'User object must be present in active session');
  console.log('  ✓ Session active for:', meData.user.email);

  // 5. Fetch Requests (CRM)
  console.log('\n[5/9] Testing GET /api/requests (CRM)...');
  const reqListRes = await fetch(`${BASE}/api/requests`, { headers: authHeaders });
  assert.strictEqual(reqListRes.status, 200);
  const reqListRaw = await reqListRes.json();
  const reqList = Array.isArray(reqListRaw) ? reqListRaw : (reqListRaw.requests || []);
  console.log('  Total inquiries in DB:', reqList.length);
  console.log('  ✓ Authenticated CRM requests listing passed');

  // 6. Public Lead Creation via Sign-Up
  console.log('\n[6/9] Testing POST /api/requests (Public Lead Submission)...');
  const newEmail = `test-lead-${Date.now()}@example.com`;
  const postReqRes = await fetch(`${BASE}/api/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: newEmail,
      vehicleCount: 5,
      priceConsent: true,
      privacyConsent: true,
      formOpenedAt: Date.now() - 5000,
      honeypot: ''
    })
  });
  assert.strictEqual(postReqRes.status, 201);
  const postReqData = await postReqRes.json();
  assert.strictEqual(postReqData.success, true);
  console.log('  ✓ Lead created successfully:', newEmail);

  // 7. Verify Lead Exists in Database via CRM API
  console.log('\n[7/9] Verifying new lead in Database...');
  const reqCheckRes = await fetch(`${BASE}/api/requests?search=${encodeURIComponent(newEmail)}`, { headers: authHeaders });
  const checkRaw = await reqCheckRes.json();
  const checkList = Array.isArray(checkRaw) ? checkRaw : (checkRaw.requests || []);
  const foundLead = checkList.find(r => r.email === newEmail);
  assert(foundLead, 'Newly created lead must exist in DB');
  console.log('  Found Lead ID:', foundLead.id, '| Status:', foundLead.status, '| Vehicles:', foundLead.vehicle_count);
  assert.strictEqual(foundLead.vehicle_count, 5);

  // Update lead status
  console.log('  Testing PATCH /api/requests/:id status update...');
  const patchRes = await fetch(`${BASE}/api/requests/${foundLead.id}`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({
      status: 'in_bearbeitung',
      notes: 'Automated test note: Called customer, needs 5 trackers.'
    })
  });
  assert.strictEqual(patchRes.status, 200);
  console.log('  ✓ Lead status successfully updated to in_bearbeitung');

  // 8. Admin User Creation & User Management
  console.log('\n[8/9] Testing Admin User Management (GET & POST /api/admin/users)...');
  const usersListRes = await fetch(`${BASE}/api/admin/users`, { headers: authHeaders });
  assert.strictEqual(usersListRes.status, 200);
  const usersData = await usersListRes.json();
  console.log('  Current admin count:', usersData.users?.length || 0);

  const testAdminEmail = `secondary-admin-${Date.now()}@cvb-office.de`;
  const createAdminRes = await fetch(`${BASE}/api/admin/users`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      email: testAdminEmail,
      password: 'StrongAdminPass2026!'
    })
  });
  assert.strictEqual(createAdminRes.status, 201);
  console.log('  ✓ Created secondary admin user:', testAdminEmail);

  // Test logging in with the newly created secondary admin!
  const secLoginRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testAdminEmail,
      password: 'StrongAdminPass2026!'
    })
  });
  assert.strictEqual(secLoginRes.status, 200);
  console.log('  ✓ Secondary admin login verified successfully!');

  // 9. Admin Content Update Persistence
  console.log('\n[9/9] Testing Content Update Persistence in PostgreSQL...');
  const testSubheadline = `Geprüfte Qualität für Wohnmobil-Vermieter (Stand: ${Date.now()})`;
  const updateContentRes = await fetch(`${BASE}/api/content`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({
      content: {
        heroSubheadline: testSubheadline
      }
    })
  });
  assert.strictEqual(updateContentRes.status, 200);

  // Fetch publicly to verify it reflects on the public site
  const verifyContentRes = await fetch(`${BASE}/api/content`);
  const verifyData = await verifyContentRes.json();
  assert.strictEqual(verifyData.content.heroSubheadline, testSubheadline);
  console.log('  ✓ Hero subheadline updated and verified on public API:');
  console.log('    ->', verifyData.content.heroSubheadline);

  console.log('\n=================================================');
  console.log('🎉 ALL 9 INDUSTRIAL-GRADE BACKEND TESTS PASSED!');
  console.log('=================================================\n');
}

runTests().catch(err => {
  console.error('\n❌ Test failure:', err);
  process.exit(1);
});
