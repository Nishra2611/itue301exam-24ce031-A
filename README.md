# SwiftParcel Courier Booking & Tracking System

A regional courier booking, parcel tracking, and hub operations web platform built with React (Vite + React Router) on the frontend and Node.js, Express, MongoDB/Mongoose, JWT, `node-cache`, and `EventEmitter` on the backend.

---

## 1. Environment Variables

### Backend (`backend/.env.example`)
Copy `backend/.env.example` to `backend/.env` and set your values:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/swiftparcel
JWT_SECRET=replace-with-a-long-random-string
JWT_EXPIRES_IN=1h
CLIENT_ORIGIN=http://localhost:5173,http://localhost:4173
```

### Frontend (`frontend/.env.example`)
Copy `frontend/.env.example` to `frontend/.env` to point the React app at the API:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

---

## 2. MongoDB Setup & Seeding

1. Start MongoDB locally on `localhost:27017` (or create a MongoDB Atlas cluster) and set `MONGO_URI` in `backend/.env`.
2. Run the seed script from `/backend` to initialize the database and collections (`Customer`, `Hub`, `Parcel`):

```bash
cd backend
npm install
npm run seed
```

`npm run seed` inserts **4 hubs** (more than the minimum 3 required), with **Rajkot Depot** set to `isOperational: false` and the remaining 3 hubs (`Surat Central Hub`, `Vadodara Sorting Centre`, `Ahmedabad Gateway`) operational, along with demo accounts:

| Role | Email | Password |
|---|---|---|
| Agent | `agent@swiftparcel.test` | `Agent@123` |
| Customer | `customer@swiftparcel.test` | `Customer@123` |

---

## 3. Backend Run Instructions

```bash
cd backend
npm install
npm start          # or: node server.js  (API runs on http://localhost:5000/api/v1)
```

---

## 4. Frontend Run Instructions

```bash
cd frontend
npm install
npm run dev        # starts the React app on http://localhost:5173
```

---

## 5. API Overview & Richardson Maturity Model

| Method | Endpoint | Access | Notes |
|---|---|---|---|
| POST | `/api/v1/auth/register` | Public | bcrypt hash, role forced to `customer` |
| POST | `/api/v1/auth/login` | Public | Returns JWT `{ id, role }` |
| GET | `/api/v1/hubs` | Public | Cached 60 s (`X-Cache: MISS \| HIT`) |
| PATCH | `/api/v1/hubs/:id` | Agent | Toggles `isOperational`, invalidates `hubs:all` cache |
| POST | `/api/v1/parcels` | Customer | Validates payload, checks operational hub, computes charge server-side |
| GET | `/api/v1/parcels/my` | Customer | Customer's parcels sorted newest first |
| PATCH | `/api/v1/parcels/:id/cancel` | Owner | Cancels only if status is `booked` |
| PATCH | `/api/v1/parcels/:id/status` | Agent | Forward-only transitions (`booked → in-transit → out-for-delivery → delivered`) |
| GET | `/api/v1/parcels` | Agent | All parcels for the Agent Panel queue |
| GET | `/api/v1/parcels/track/:trackingId` | Public | Public parcel tracking summary |

### Richardson Maturity Model: Level 2
The API reaches **Level 2** because it models domain nouns as distinct resource URIs (`/hubs`, `/parcels`) and uses standard HTTP verbs (`GET`, `POST`, `PATCH`) with appropriate status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`). It does not reach Level 3 because responses do not include hypermedia links (HATEOAS) describing available next state transitions.

---

## 6. Lazy Loading Performance Measurement (Task 2)

`AgentPanel` is split out using `React.lazy()` + `<Suspense fallback="Loading agent tools…">` and is only reachable when authenticated with `role === 'agent'`; non-agent users are redirected before the chunk renders.

| Build | Main JS Bundle Size |
|---|---|
| Before Lazy Loading | 187.66 kB (60.59 kB gzip) |
| After Lazy Loading | 184.51 kB (60.12 kB gzip) + `AgentPanel` chunk 4.36 kB (1.69 kB gzip) |

*(In the current redesigned build, `AgentPanel` remains split into its own separate `AgentPanel-*.js` chunk of 11.24 kB / 3.30 kB gzip alongside the 243.01 kB main bundle.)*

### Verification Artifacts & Screenshots
1. **Build output showing a separate `AgentPanel` chunk**: Run `cd frontend && npm run build` (baseline captured in `docs/evidence/build-before-lazy.txt` and `docs/evidence/build-after-lazy.txt`).
2. **DevTools Network tab on Slow 3G**: Run `cd frontend && npm run preview`, open Chrome DevTools → **Network** → **Slow 3G**, load `/` (only `index-*.js` and CSS load), then sign in as the agent to `/agent` to observe `AgentPanel-*.js` downloading on demand (throttled capture recorded in `docs/evidence/network-slow3g.txt`).

---

## 7. Cache Performance Measurement (Task 5)

`GET /api/v1/hubs` uses `node-cache` (key `hubs:all`, 60 s TTL) and `PATCH /api/v1/hubs/:id` calls `cache.del('hubs:all')` to invalidate stale data immediately.

| Request | Cache Status | Response Time |
|---|---|---|
| 1 | MISS | 5.04 ms |
| 2 | MISS | 16.86 ms |
| 3 | MISS | 8.16 ms |
| 4 | HIT | 6.99 ms |
| 5 | HIT | 7.63 ms |
| 6 | HIT | 4.49 ms |
| Average | MISS | 10.02 ms |
| Average | HIT | 6.37 ms |

Cache `HIT` responses are faster on average (6.37 ms vs 10.02 ms) because they serve the hub list from memory without a MongoDB query round trip, a gap that grows significantly under remote database latency and concurrent traffic.

---

## 8. Scaling Analysis (Task 5)

When running three backend instances behind a load balancer, the in-memory `node-cache` on each instance becomes isolated and inconsistent—a hub toggled on instance A remains stale on instances B and C until their TTL expires, lowering cache hit rates. Similarly, the in-process `EventEmitter` only delivers events to listeners inside the same Node process, so notifications are missed by other instances and lost if a process restarts. To scale safely, replace `node-cache` with a shared external **Redis** cache (one shared store and instant invalidation across all instances) and replace `EventEmitter` with a durable message queue/broker (**BullMQ/Redis, RabbitMQ, or SQS**) consumed by background workers with retries. Removing in-memory cache and event state keeps all three API servers **stateless** (alongside stateless JWT authentication), allowing the load balancer to route any request to any instance and instances to scale or restart freely.
