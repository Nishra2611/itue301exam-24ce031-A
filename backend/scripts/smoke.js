// End-to-end API smoke test. Usage: API=http://localhost:5000/api/v1 node scripts/smoke.js
const API = process.env.API || 'http://localhost:5000/api/v1';
let pass = 0, fail = 0;
const ok = (cond, label, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${cond ? '' : '  -> ' + extra}`); };
const call = async (method, path, { token, body } = {}) => {
  const t0 = performance.now();
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, cache: res.headers.get('x-cache'), ms: performance.now() - t0, headers: res.headers };
};
const uniq = Date.now();

(async () => {
  // --- auth
  const email = `t${uniq}@mail.test`;
  let r = await call('POST', '/auth/register', { body: { name: 'Tester', email, password: 'secret12', phone: '9876543210', role: 'agent' } });
  ok(r.status === 201 && r.json.data.role === 'customer', 'register -> 201, client-sent role "agent" ignored');
  ok(!JSON.stringify(r.json).includes('password'), 'register response has no password field');
  r = await call('POST', '/auth/register', { body: { name: 'Tester', email, password: 'secret12' } });
  ok(r.status === 409 && /Email is already registered/.test(r.json.message), 'duplicate email -> 409 with friendly message', JSON.stringify(r.json));
  console.log('      sample 409 body:', JSON.stringify(r.json));
  r = await call('POST', '/auth/register', { body: { name: 'T', email: 'bad', password: 'secret12' } });
  ok(r.status === 400 && Array.isArray(r.json.errors), 'invalid name/email -> 400 ValidationError list', JSON.stringify(r.json));
  console.log('      sample 400 body:', JSON.stringify(r.json));
  r = await call('POST', '/auth/login', { body: { email, password: 'wrong' } });
  ok(r.status === 401, 'wrong password -> 401');
  r = await call('POST', '/auth/login', { body: { email, password: 'secret12' } });
  const custToken = r.json.data && r.json.data.token;
  ok(r.status === 200 && custToken && !JSON.stringify(r.json).includes('$2'), 'login -> 200 + JWT, no hash leaked');
  const claims = JSON.parse(Buffer.from(custToken.split('.')[1], 'base64url'));
  ok(claims.id && claims.role === 'customer' && claims.exp - claims.iat === 3600, 'JWT has id, role, 1h expiry');
  r = await call('POST', '/auth/login', { body: { email: 'agent@swiftparcel.test', password: 'Agent@123' } });
  const agentToken = r.json.data && r.json.data.token;
  ok(r.status === 200 && r.json.data.customer.role === 'agent', 'seeded agent login');

  // --- guards
  r = await call('GET', '/parcels/my');
  ok(r.status === 401, 'no token -> 401');
  r = await call('GET', '/parcels/my', { token: 'garbage' });
  ok(r.status === 401, 'bad token -> 401');
  r = await call('GET', '/parcels/my', { token: agentToken });
  ok(r.status === 403, 'agent on customer route -> 403');
  r = await call('GET', '/nope');
  ok(r.status === 404 && r.json.success === false && !JSON.stringify(r.json).includes('at '), 'unknown route -> structured 404');

  // --- hubs + cache
  const times = { MISS: [], HIT: [] };
  r = await call('GET', '/hubs');
  ok(r.status === 200 && r.json.data.length >= 3, 'GET /hubs lists >=3 hubs');
  const hubs = r.json.data;
  const goodHub = hubs.find((h) => h.isOperational), badHub = hubs.find((h) => !h.isOperational);
  ok(!!badHub, 'seed has a non-operational hub');
  r = await call('PATCH', `/hubs/${goodHub._id}`, { token: custToken });
  ok(r.status === 403, 'customer cannot toggle hub -> 403');
  // measure: invalidate by toggling twice (agent), then 3 MISS (re-prime each time) + 3 HIT
  for (let i = 0; i < 3; i++) {
    await call('PATCH', `/hubs/${badHub._id}`, { token: agentToken }); // invalidates cache
    await call('PATCH', `/hubs/${badHub._id}`, { token: agentToken }); // back to original state
    const m = await call('GET', '/hubs'); times[m.cache || 'NONE']?.push(m.ms);
    const h = await call('GET', '/hubs'); times[h.cache || 'NONE']?.push(h.ms);
  }
  ok(times.MISS.length === 3 && times.HIT.length === 3, 'X-Cache MISS then HIT observed 3x each', JSON.stringify(times));
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  console.log(`      MISS ms: ${times.MISS.map((n) => n.toFixed(2))}  avg ${avg(times.MISS).toFixed(2)}`);
  console.log(`      HIT  ms: ${times.HIT.map((n) => n.toFixed(2))}  avg ${avg(times.HIT).toFixed(2)}`);
  // invalidation shows updated hub
  await call('GET', '/hubs');
  r = await call('PATCH', `/hubs/${badHub._id}`, { token: agentToken });
  const flipped = r.json.data.isOperational;
  r = await call('GET', '/hubs');
  ok(r.cache === 'MISS' && r.json.data.find((h) => h._id === badHub._id).isOperational === flipped, 'PATCH hub -> next GET is MISS with updated hub');
  await call('PATCH', `/hubs/${badHub._id}`, { token: agentToken }); // restore
  r = await call('PATCH', `/hubs/not-an-id`, { token: agentToken });
  ok(r.status === 400, 'invalid ObjectId -> 400 (CastError)');
  console.log('      sample CastError body:', JSON.stringify(r.json));
  r = await call('PATCH', `/hubs/64b7f0f0f0f0f0f0f0f0f0f0`, { token: agentToken });
  ok(r.status === 404, 'unknown hub -> 404');

  // --- parcels
  const book = (body, token = custToken) => call('POST', '/parcels', { token, body });
  r = await book({ originHubId: goodHub._id, destinationCity: '', weightKg: 2 });
  ok(r.status === 400, 'validateParcel: empty destination -> 400');
  r = await book({ originHubId: goodHub._id, destinationCity: 'Pune', weightKg: '2' });
  ok(r.status === 400, 'validateParcel: weight as string -> 400');
  r = await book({ originHubId: goodHub._id, destinationCity: 'Pune', weightKg: 2, serviceType: 'drone' });
  ok(r.status === 400, 'validateParcel: bad serviceType -> 400');
  r = await book({ originHubId: goodHub._id, destinationCity: 'Pune', weightKg: 31 });
  ok(r.status === 400 && r.json.errors, 'weight > 30 -> 400 (schema max)', JSON.stringify(r.json));
  r = await book({ originHubId: goodHub._id, destinationCity: 'Pune', weightKg: 0.05 });
  ok(r.status === 400, 'weight < 0.1 -> 400 (schema min)');
  r = await book({ originHubId: badHub._id, destinationCity: 'Pune', weightKg: 2 });
  ok(r.status === 400 && /not operational/.test(r.json.message), 'non-operational hub -> 400');
  r = await book({ originHubId: '64b7f0f0f0f0f0f0f0f0f0f0', destinationCity: 'Pune', weightKg: 2 });
  ok(r.status === 400 && /does not exist/.test(r.json.message), 'missing hub -> 400');
  r = await book({ originHubId: goodHub._id, destinationCity: 'Pune', weightKg: 2 }, agentToken);
  ok(r.status === 403, 'agent cannot book -> 403');

  const t0 = Date.now();
  r = await book({ originHubId: goodHub._id, destinationCity: 'Pune', weightKg: 2, serviceType: 'express', charge: 1 });
  ok(r.status === 201 && r.json.data.charge === 135, '2 kg express = Rs.135, client charge ignored', JSON.stringify(r.json.data));
  ok(r.ms < 1500, `201 returned in ${r.ms.toFixed(0)} ms (not blocked by 2 s notification)`);
  const p1 = r.json.data;
  ok(/^SP\d{17}$/.test(p1.trackingId), 'trackingId format SP+timestamp+4 digits', p1.trackingId);
  r = await book({ originHubId: goodHub._id, destinationCity: 'Mumbai', weightKg: 1.5 });
  ok(r.json.data.charge === 80 && r.json.data.serviceType === 'standard', '1.5 kg standard = Rs.80');
  const p2 = r.json.data;
  r = await book({ originHubId: goodHub._id, destinationCity: 'Nashik', weightKg: 0.3, serviceType: 'express' });
  ok(r.json.data.charge === 84, '0.3 kg express = (50+6)*1.5 = Rs.84', r.json.data.charge);

  r = await call('GET', '/parcels/my', { token: custToken });
  ok(r.status === 200 && r.json.count === 3, 'GET /parcels/my returns own 3 parcels');
  ok(new Date(r.json.data[0].createdAt) >= new Date(r.json.data[2].createdAt), 'sorted newest first');
  ok(r.json.data[0].originHubId && r.json.data[0].originHubId.name && !r.json.data[0].originHubId.pincode, 'originHubId populated with name+city only');

  // cancel
  r = await call('PATCH', `/parcels/${p2._id}/cancel`, { token: agentToken });
  ok(r.status === 403, 'non-owner cancel -> 403');
  r = await call('PATCH', `/parcels/${p2._id}/cancel`, { token: custToken });
  ok(r.status === 200 && r.json.data.status === 'cancelled', 'owner cancel booked parcel -> 200');
  r = await call('PATCH', `/parcels/${p2._id}/cancel`, { token: custToken });
  ok(r.status === 400, 'cancel again -> 400');
  r = await call('PATCH', `/parcels/xyz/cancel`, { token: custToken });
  ok(r.status === 400, 'cancel invalid id -> 400');
  r = await call('PATCH', `/parcels/64b7f0f0f0f0f0f0f0f0f0f0/cancel`, { token: custToken });
  ok(r.status === 404, 'cancel unknown -> 404');

  // status flow
  r = await call('PATCH', `/parcels/${p1._id}/status`, { token: custToken });
  ok(r.status === 403, 'customer cannot update status -> 403');
  r = await call('PATCH', `/parcels/${p1._id}/status`, { token: agentToken, body: { status: 'delivered' } });
  ok(r.status === 400, 'skipping booked -> delivered -> 400');
  r = await call('PATCH', `/parcels/${p1._id}/status`, { token: agentToken, body: { status: 'booked' } });
  ok(r.status === 400, 'backward/same move -> 400');
  for (const next of ['in-transit', 'out-for-delivery', 'delivered']) {
    r = await call('PATCH', `/parcels/${p1._id}/status`, { token: agentToken });
    ok(r.status === 200 && r.json.data.status === next, `advance -> ${next}`, JSON.stringify(r.json));
  }
  r = await call('PATCH', `/parcels/${p1._id}/status`, { token: agentToken });
  ok(r.status === 400, 'delivered is terminal -> 400');
  r = await call('PATCH', `/parcels/${p2._id}/status`, { token: agentToken });
  ok(r.status === 400, 'cancelled parcel cannot advance -> 400');
  r = await call('PATCH', `/parcels/${p1._id}/cancel`, { token: custToken });
  ok(r.status === 400, 'delivered parcel cannot be cancelled -> 400');

  // agent list + public tracking
  r = await call('GET', '/parcels', { token: agentToken });
  ok(r.status === 200 && r.json.count >= 3 && r.json.data[0].customerId.email, 'agent lists all parcels with customer info');
  r = await call('GET', '/parcels', { token: custToken });
  ok(r.status === 403, 'customer cannot list all -> 403');
  r = await call('GET', `/parcels/track/${p1.trackingId}`);
  ok(r.status === 200 && r.json.data.status === 'delivered' && !r.json.data.customerId, 'public tracking works, no customer data');
  r = await call('GET', `/parcels/track/SP000`);
  ok(r.status === 404, 'tracking unknown -> 404');

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
