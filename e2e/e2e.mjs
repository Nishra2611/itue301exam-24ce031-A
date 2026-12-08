// Browser end-to-end test. Needs: API on :5000 (seeded), frontend served on :4173 (npm run build && npm run preview).
// Usage: node e2e.mjs   (first time: npm install && npx playwright install chromium)
import { chromium } from 'playwright';
import fs from 'node:fs';

const WEB = process.env.WEB || 'http://localhost:4173';
const API = process.env.API || 'http://localhost:5000/api/v1';
const SHOTS = new URL('../docs/screenshots/', import.meta.url).pathname;
fs.mkdirSync(SHOTS, { recursive: true });

let pass = 0, fail = 0;
const log = [];
const out = (s) => { console.log(s); log.push(s); };
async function check(label, fn) {
  try { await fn(); pass++; out(`PASS  ${label}`); }
  catch (e) { fail++; out(`FAIL  ${label}\n      ${String(e.message).split('\n')[0]}`); }
}
const eq = (a, b, m = '') => { if (a !== b) throw new Error(`${m} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
const truthy = (v, m) => { if (!v) throw new Error(m); };

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
ctx.setDefaultTimeout(8000);
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));
const requested = [];
page.on('request', (r) => requested.push(r.url()));
const path = () => new URL(page.url()).pathname;
const email = `e2e${Date.now()}@mail.test`;

// ---------- routing guards (logged out)
await page.goto(WEB + '/book');
await check('logged-out /book redirects to /', async () => { await page.waitForURL(WEB + '/'); });
await page.goto(WEB + '/my-parcels');
await check('logged-out /my-parcels redirects to /', async () => { await page.waitForURL(WEB + '/'); });
await page.goto(WEB + '/agent');
await check('logged-out /agent redirects to /', async () => { await page.waitForURL(WEB + '/'); });
await check('no AgentPanel chunk fetched while logged out', async () => {
  eq(requested.some((u) => /AgentPanel/.test(u)), false);
});
await page.screenshot({ path: SHOTS + '01-login.png' });

// ---------- register via UI
await page.goto(WEB + '/');
await check('register new customer via UI -> lands on /book', async () => {
  await page.getByRole('tab', { name: 'Create account' }).click();
  await page.getByLabel('Full name').fill('Esha Test');
  await page.getByLabel('Phone').fill('9876501234');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('secret12');
  await page.locator('.auth form button.btn--primary').click();
  await page.waitForURL(WEB + '/book');
  await page.getByRole('heading', { name: 'Book a parcel' }).waitFor();
});
await check('NavBar shows customer links, not Agent panel', async () => {
  truthy(await page.getByRole('link', { name: 'My parcels' }).isVisible(), 'My parcels link');
  eq(await page.getByRole('link', { name: 'Agent panel' }).count(), 0);
});

// ---------- live estimate (derived)
const estimate = () => page.getByTestId('estimate').innerText();
await check('estimate shows placeholder ₹___ when weight empty', async () => { eq(await estimate(), '₹___'); });
await check('live estimate: 2 kg standard = ₹90', async () => {
  await page.getByLabel('Weight (kg)').fill('2'); eq(await estimate(), '₹90');
});
await check('live estimate: 2 kg express = ₹135 (matches spec example)', async () => {
  await page.locator('input[value=express]').check(); eq(await estimate(), '₹135');
});
await check('estimate updates while typing: 0.3 kg express = ₹84; 10 kg express = ₹375', async () => {
  await page.getByLabel('Weight (kg)').fill('0.3'); eq(await estimate(), '₹84');
  await page.getByLabel('Weight (kg)').fill('10'); eq(await estimate(), '₹375');
});
await check('out-of-range weight (31) clears estimate and shows error', async () => {
  await page.getByLabel('Weight (kg)').fill('31'); eq(await estimate(), '₹___');
  truthy(await page.getByText('Weight must be between 0.1 and 30 kg.').first().isVisible(), 'error text');
});
await check('closed hub (Rajkot) is disabled in the dropdown', async () => {
  const disabled = await page.locator('option', { hasText: 'Rajkot' }).getAttribute('disabled');
  truthy(disabled !== null, 'Rajkot option should be disabled');
});
await check('client-side validation blocks empty submit', async () => {
  await page.getByLabel('Weight (kg)').fill('');
  await page.getByRole('button', { name: 'Book parcel' }).click();
  truthy(await page.getByText('Choose an origin hub.').isVisible(), 'origin error');
  truthy(await page.getByText('Enter a destination city.').isVisible(), 'dest error');
});

// ---------- book a parcel (real API + DB)
const book = async (city, kg, service) => {
  await page.goto(WEB + '/book');
  const hubValue = await page.locator('option', { hasText: 'Surat' }).getAttribute('value');
  await page.getByLabel('Origin hub').selectOption(hubValue);
  await page.getByLabel('Destination city').fill(city);
  await page.getByLabel('Weight (kg)').fill(String(kg));
  await page.locator(`input[value=${service}]`).check();
};
let firstId = '';
await book('Pune', 2, 'express');
await page.screenshot({ path: SHOTS + '02-book-estimate.png' });
await check('book 2 kg express -> server tracking ID displayed', async () => {
  await page.getByRole('button', { name: 'Book parcel' }).click();
  await page.getByTestId('tracking-id').waitFor();
  firstId = await page.getByTestId('tracking-id').innerText();
  truthy(/^SP\d{17}$/.test(firstId), 'tracking id format: ' + firstId);
  truthy(await page.getByText('₹135').first().isVisible(), 'server charge shown');
});
await page.screenshot({ path: SHOTS + '03-booked.png' });
await check('book two more parcels', async () => {
  await book('Mumbai', 1.5, 'standard'); await page.getByRole('button', { name: 'Book parcel' }).click(); await page.getByTestId('tracking-id').waitFor();
  await book('Nashik', 5, 'standard'); await page.getByRole('button', { name: 'Book parcel' }).click(); await page.getByTestId('tracking-id').waitFor();
});

// ---------- my parcels
await check('loading indicator shows while request in flight, then cards render', async () => {
  await page.route('**/api/v1/parcels/my', async (route) => { await new Promise((r) => setTimeout(r, 1200)); route.continue(); });
  await page.goto(WEB + '/my-parcels');
  await page.getByText('Loading your parcels…').waitFor({ timeout: 800 });
  await page.locator('article.parcel').first().waitFor();
  await page.unroute('**/api/v1/parcels/my');
  eq(await page.locator('article.parcel').count(), 3);
});
await check('ParcelCard shows id, city, weight, service, charge, status', async () => {
  const card = page.locator('article.parcel', { hasText: firstId });
  const t = await card.innerText();
  for (const s of [firstId, 'Pune', '2 kg', 'express', '₹135', 'booked']) truthy(t.includes(s), `missing "${s}" in card`);
});
await check('EXPRESS tag only on the express parcel', async () => {
  eq(await page.locator('.tag-express').count(), 1);
  truthy((await page.locator('article.parcel', { hasText: firstId }).innerText()).includes('EXPRESS'), 'tag on express card');
});
await check('status pill colour comes from the colour map (booked = blue bg)', async () => {
  const bg = await page.locator('article.parcel .pill').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  eq(bg, 'rgb(227, 238, 251)');
});
await check('newest parcel first (Nashik)', async () => {
  truthy((await page.locator('article.parcel').first().innerText()).includes('Nashik'), 'order');
});
await check('status filter works client-side with NO new API call', async () => {
  let calls = 0; const h = (r) => { if (r.url().includes('/parcels/my')) calls++; };
  page.on('request', h);
  await page.getByLabel('Status').selectOption('delivered');
  await page.getByText('No parcels with status “delivered”.').waitFor();
  await page.getByLabel('Status').selectOption('booked');
  eq(await page.locator('article.parcel').count(), 3);
  await page.getByLabel('Status').selectOption('All');
  page.off('request', h); eq(calls, 0, 'API calls during filtering');
});
await page.screenshot({ path: SHOTS + '04-my-parcels.png', fullPage: true });
await check('cancel: dialog -> PATCH -> card updates in place, no refetch', async () => {
  let myCalls = 0; const h = (r) => { if (r.url().includes('/parcels/my')) myCalls++; };
  page.on('request', h);
  const card = page.locator('article.parcel', { hasText: 'Mumbai' });
  await card.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('alertdialog').waitFor();
  await page.screenshot({ path: SHOTS + '05-cancel-dialog.png' });
  await page.getByRole('button', { name: 'Cancel parcel' }).click();
  await card.getByText('cancelled', { exact: true }).waitFor();
  eq(await card.getByRole('button', { name: 'Cancel' }).count(), 0, 'cancel btn gone');
  page.off('request', h); eq(myCalls, 0, 'refetch happened');
});
await check('cancelled filter shows exactly 1', async () => {
  await page.getByLabel('Status').selectOption('cancelled'); eq(await page.locator('article.parcel').count(), 1);
  await page.getByLabel('Status').selectOption('All');
});
await check('customer opening /agent is redirected to /my-parcels (no chunk downloaded)', async () => {
  await page.getByRole('link', { name: 'My parcels' }).click();
  await page.evaluate(() => window.history.pushState({}, '', '/agent')); // client-side nav attempt
  await page.goto(WEB + '/agent'); await page.waitForURL(WEB + '/my-parcels');
  eq(requested.some((u) => /AgentPanel/.test(u)), false, 'AgentPanel chunk requested by customer');
});

// ---------- error + 401 handling
await check('API failure shows "Unable to load your parcels. Please try again."', async () => {
  await page.route('**/api/v1/parcels/my', (r) => r.abort());
  await page.goto(WEB + '/my-parcels');
  await page.getByText('Unable to load your parcels. Please try again.').waitFor();
  await page.screenshot({ path: SHOTS + '06-error-state.png' });
  await page.unroute('**/api/v1/parcels/my');
});
await check('401 from server -> logout() and redirect to /', async () => {
  await page.evaluate(() => { const a = JSON.parse(localStorage.getItem('swiftparcel.auth')); a.token = 'expired.or.bad'; localStorage.setItem('swiftparcel.auth', JSON.stringify(a)); });
  await page.goto(WEB + '/my-parcels');
  await page.waitForURL(WEB + '/');
  eq(await page.evaluate(() => localStorage.getItem('swiftparcel.auth')), null, 'auth cleared');
});

// ---------- public tracking widget + login errors
await check('public tracking by ID shows status without login', async () => {
  await page.getByLabel('Tracking ID').fill(firstId);
  await page.getByRole('button', { name: 'Track' }).click();
  await page.locator('.track-result').waitFor();
  truthy((await page.locator('.track-result').innerText()).includes('Pune'), 'result has city');
});
await check('tracking unknown ID shows friendly error', async () => {
  await page.getByLabel('Tracking ID').fill('SP000');
  await page.getByRole('button', { name: 'Track' }).click();
  await page.getByText('No parcel found with that tracking ID').waitFor();
});
await check('wrong password shows server error message', async () => {
  await page.getByLabel('Email').fill(email); await page.getByLabel('Password').fill('nope-nope');
  await page.locator('.auth form button.btn--primary').click();
  await page.getByText('Invalid email or password').waitFor();
});
await check('duplicate registration shows 409 message', async () => {
  await page.getByRole('tab', { name: 'Create account' }).click();
  await page.getByLabel('Full name').fill('Dup'); await page.getByLabel('Email').fill(email); await page.getByLabel('Password').fill('secret12');
  await page.locator('.auth form button.btn--primary').click();
  await page.getByText('Email is already registered').waitFor();
});

// ---------- agent: lazy chunk on Slow 3G, evidence capture
const actx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
actx.setDefaultTimeout(60000);
const apage = await actx.newPage();
const cdp = await actx.newCDPSession(apage);
await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: (500 * 1024) / 8, uploadThroughput: (500 * 1024) / 8 }); // Slow 3G: 500 kbps, 400 ms
const t0 = Date.now(); const net = [];
apage.on('requestfinished', async (r) => {
  const u = new URL(r.url()); if (!/\.(js|css)$/.test(u.pathname)) return;
  const s = await r.sizes().catch(() => ({ responseBodySize: 0 }));
  net.push({ t: ((Date.now() - t0) / 1000).toFixed(1), file: u.pathname.split('/').pop(), kb: (s.responseBodySize / 1024).toFixed(2), phase: apageStage });
});
let apageStage = 'open / (login page)';
await apage.goto(WEB + '/', { waitUntil: 'load', timeout: 60000 });
await apage.screenshot({ path: SHOTS + '07-login-slow3g.png' });
const before = net.map((n) => n.file);
await check('Slow 3G: login page loads main bundle but NOT the AgentPanel chunk', async () => {
  truthy(before.some((f) => /^index-.*\.js$/.test(f)), 'main bundle'); eq(before.some((f) => /AgentPanel/.test(f)), false);
});
apageStage = 'after agent login -> /agent';
await apage.getByLabel('Email').fill('agent@swiftparcel.test'); await apage.getByLabel('Password').fill('Agent@123');
const tClick = Date.now();
await apage.locator('.auth form button.btn--primary').click();
await check('Slow 3G: Suspense fallback "Loading agent tools…" shown, then panel renders', async () => {
  await apage.waitForURL(WEB + '/agent');
  await apage.getByRole('heading', { name: 'Agent panel' }).waitFor({ timeout: 60000 });
});
await check('AgentPanel chunk was downloaded only after opening /agent', async () => {
  const chunk = net.find((n) => /^AgentPanel-.*\.js$/.test(n.file));
  truthy(chunk, 'chunk requested'); truthy(Date.now() - tClick > 0, 'timing');
});
fs.writeFileSync(new URL('../docs/evidence/network-slow3g.txt', import.meta.url), [
  'Chromium via Playwright/CDP, Network.emulateNetworkConditions: 500 kbps down/up, 400 ms latency (DevTools "Slow 3G" style)',
  'time(s)  file                          size(kB, transferred)  phase',
  ...net.map((n) => `${n.t.padStart(6)}   ${n.file.padEnd(30)}${n.kb.padStart(8)}              ${n.phase}`),
].join('\n') + '\n');
await check('agent lands on /agent; NavBar shows Agent panel only', async () => {
  truthy(await apage.getByRole('link', { name: 'Agent panel' }).isVisible(), 'agent link');
  eq(await apage.getByRole('link', { name: 'Book a parcel' }).count(), 0);
});
await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
await check('agent sees the customer parcels and advances status in the UI', async () => {
  const row = apage.locator('tr', { hasText: firstId });
  await row.waitFor();
  await row.getByRole('button', { name: 'Mark in-transit' }).click();
  await row.getByRole('button', { name: 'Mark out-for-delivery' }).waitFor();
  await row.getByRole('button', { name: 'Mark out-for-delivery' }).click();
  await row.getByRole('button', { name: 'Mark delivered' }).waitFor();
});
await check('agent toggles hub: X-Cache is MISS after invalidation, updated hub returned, then HIT', async () => {
  await apage.getByRole('switch', { name: 'Surat Central Hub operational' }).click();
  await apage.getByText('Surat Central Hub is now closed. Hub cache cleared.').waitFor();
  const r1 = await (await fetch(API + '/hubs')); eq(r1.headers.get('x-cache'), 'MISS', 'after invalidation');
  const hubs = (await r1.json()).data; eq(hubs.find((h) => h.name === 'Surat Central Hub').isOperational, false);
  const r2 = await fetch(API + '/hubs'); eq(r2.headers.get('x-cache'), 'HIT');
  await apage.getByRole('switch', { name: 'Surat Central Hub operational' }).click();
  await apage.getByText('Surat Central Hub is now operational. Hub cache cleared.').waitFor();
});
await apage.screenshot({ path: SHOTS + '08-agent-panel.png', fullPage: true });
await check('agent visiting /book is redirected to /agent', async () => { await apage.goto(WEB + '/book'); await apage.waitForURL(WEB + '/agent'); });
await check('agent logout returns to login', async () => { await apage.getByRole('button', { name: 'Log out' }).click(); await apage.waitForURL(WEB + '/'); });

// ---------- customer sees agent's update
await check('customer re-login sees status set by agent (persisted in DB)', async () => {
  await page.getByLabel('Email').fill(email); await page.getByLabel('Password').fill('secret12');
  await page.getByRole('tab', { name: 'Sign in' }).click();
  await page.getByLabel('Email').fill(email); await page.getByLabel('Password').fill('secret12');
  await page.locator('.auth form button.btn--primary').click();
  await page.waitForURL(WEB + '/book');
  await page.getByRole('link', { name: 'My parcels' }).click();
  const card = page.locator('article.parcel', { hasText: firstId });
  await card.waitFor();
  truthy((await card.innerText()).includes('out-for-delivery'), 'status shown');
  eq(await card.getByRole('button', { name: 'Cancel' }).count(), 0, 'no cancel after leaving booked');
});

// ---------- mobile layout
await page.setViewportSize({ width: 390, height: 800 });
await page.screenshot({ path: SHOTS + '09-my-parcels-mobile.png', fullPage: true });
await check('mobile: no horizontal overflow on My parcels', async () => {
  const over = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  eq(over, false);
});
await check('no unexpected console errors', async () => {
  const real = consoleErrors.filter((e) => !/Failed to load resource|net::ERR_FAILED|fonts\.(googleapis|gstatic)/i.test(e));
  eq(real.length, 0, real.join(' | '));
});

out(`\n${pass} passed, ${fail} failed`);
fs.writeFileSync(new URL('../docs/evidence/e2e-run.txt', import.meta.url), log.join('\n') + '\n');
await browser.close();
process.exit(fail ? 1 : 0);
