// Books one parcel and prints how long the HTTP response took. Watch the API console: the
// "[POST] [/api/v1/parcels] [201] [.. ms]" line appears BEFORE "[NOTIFY] done" (2 s later).
const API = process.env.API || 'http://localhost:5000/api/v1';
(async () => {
  const H = { 'Content-Type': 'application/json' };
  const login = await (await fetch(API + '/auth/login', { method: 'POST', headers: H, body: JSON.stringify({ email: 'customer@swiftparcel.test', password: 'Customer@123' }) })).json();
  const token = login.data.token;
  const hubs = (await (await fetch(API + '/hubs')).json()).data.filter((h) => h.isOperational);
  const t = performance.now();
  const res = await fetch(API + '/parcels', { method: 'POST', headers: { ...H, Authorization: `Bearer ${token}` }, body: JSON.stringify({ originHubId: hubs[0]._id, destinationCity: 'Pune', weightKg: 2, serviceType: 'express' }) });
  const body = await res.json();
  console.log(`client received HTTP ${res.status} in ${(performance.now() - t).toFixed(1)} ms, trackingId=${body.data.trackingId}`);
})().catch((e) => { console.error(e.message); process.exit(1); });
