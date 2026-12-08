// Measures GET /hubs: 3 cache MISS and 3 cache HIT response times. Usage: node scripts/cache-benchmark.js
const API = process.env.API || 'http://localhost:5000/api/v1';
const j = (m, p, token) => fetch(API + p, { method: m, headers: token ? { Authorization: `Bearer ${token}` } : {} });
const time = async (p) => { const t = performance.now(); const r = await j('GET', p); await r.arrayBuffer(); return { ms: performance.now() - t, cache: r.headers.get('x-cache') }; };

(async () => {
  const login = await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'agent@swiftparcel.test', password: 'Agent@123' }) });
  const token = (await login.json()).data.token;
  const hubs = (await (await j('GET', '/hubs')).json()).data;
  const miss = [], hit = [];
  for (let i = 0; i < 3; i++) {
    await j('PATCH', `/hubs/${hubs[0]._id}`, token); await j('PATCH', `/hubs/${hubs[0]._id}`, token); // invalidate (toggle twice = unchanged data)
    const m = await time('/hubs'); const h = await time('/hubs');
    if (m.cache !== 'MISS' || h.cache !== 'HIT') throw new Error(`unexpected X-Cache: ${m.cache}/${h.cache}`);
    miss.push(m.ms); hit.push(h.ms);
  }
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  console.log('| Run | X-Cache: MISS (ms) | X-Cache: HIT (ms) |\n|---|---|---|');
  miss.forEach((m, i) => console.log(`| ${i + 1} | ${m.toFixed(2)} | ${hit[i].toFixed(2)} |`));
  console.log(`| **Average** | **${avg(miss).toFixed(2)}** | **${avg(hit).toFixed(2)}** |`);
})().catch((e) => { console.error(e.message); process.exit(1); });
