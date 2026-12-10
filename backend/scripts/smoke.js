// اجرا: npm run smoke   (یا: node scripts/smoke.js https://example.ir/api)
const base = process.argv[2] || 'http://localhost:4000/api';
let fail = 0;
const eq = (a, b) => { if (a !== b) throw new Error(`expected ${b}, got ${a}`); };
const t = async (name, fn) => { try { await fn(); console.log('OK  ', name); } catch (e) { fail++; console.log('FAIL', name, '-', e.message); } };
const post = (p, body, headers = {}) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

(async () => {
  await t('health', async () => eq((await fetch(base + '/health')).status, 200));
  await t('public product list', async () => eq((await fetch(base + '/products')).status, 200));
  await t('security headers', async () => eq((await fetch(base + '/health')).headers.get('x-content-type-options'), 'nosniff'));
  for (const p of ['/products/admin/all', '/admin/stats', '/orders', '/orders/admin', '/discounts', '/reviews/admin', '/wishlist', '/auth/me'])
    await t(`login required: GET ${p}`, async () => eq((await fetch(base + p)).status, 401));
  await t('upload requires admin', async () => eq((await post('/uploads', {})).status, 401));
  await t('invalid login body rejected', async () => eq((await post('/auth/login', { username: 1, password: 2 })).status, 400));
  await t('unknown fields rejected', async () => eq((await post('/auth/otp', { phone: '09120000000', purpose: 'login', x: 1 })).status, 400));
  await t('foreign origin blocked', async () => eq((await post('/auth/logout', {}, { Origin: 'https://evil.example' })).status, 403));
  await t('mock payment not available to guests', async () => eq((await post('/orders/000000000000000000000000/mock-pay', {})).status, 401));
  console.log(fail ? `\n${fail} test failed` : '\nall passed');
  process.exit(fail ? 1 : 0);
})();
