import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { rupees } from '../utils/charge.js';
import { ServiceBadge, StatusBadge } from '../components/StatusBadge.jsx';
import ParcelDetailDrawer from '../components/ParcelDetailDrawer.jsx';
import { AgentDashboardSkeleton } from '../components/Skeleton.jsx';
import {
  ActivityIcon,
  AlertCircleIcon,
  ArrowRightIcon,
  BuildingIcon,
  CheckCircleIcon,
  ClockIcon,
  PackageIcon,
  RefreshIcon,
  SearchIcon,
  TruckIcon,
  XIcon,
} from '../components/Icons.jsx';

const FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];
const QUEUE_FILTERS = ['All', 'Active', 'booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled'];

export default function AgentPanel() {
  const { token, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [hubs, setHubs] = useState([]);
  const [cacheState, setCacheState] = useState(null);
  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState('');

  const [search, setSearch] = useState('');
  const [queueFilter, setQueueFilter] = useState('All');
  const [selectedParcel, setSelectedParcel] = useState(null);

  const unauthorized = useCallback(() => {
    logout();
    navigate('/', { replace: true });
  }, [logout, navigate]);

  const loadHubs = useCallback(async () => {
    const res = await api('/hubs');
    setHubs(res.data);
    setCacheState(res._cache);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [, p] = await Promise.all([loadHubs(), api('/parcels', { token })]);
      setParcels(p.data);
    } catch (err) {
      if (err.status === 401) return unauthorized();
      setError('Unable to load agent data. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [token, loadHubs, unauthorized]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [, p] = await Promise.all([loadHubs(), api('/parcels', { token })]);
        if (!cancelled) setParcels(p.data);
      } catch (err) {
        if (cancelled) return;
        if (err.status === 401) return unauthorized();
        setError('Unable to load agent data. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, loadHubs, unauthorized]);

  const toggleHub = async (hub) => {
    setBusy(hub._id);
    setMessage('');
    try {
      const res = await api(`/hubs/${hub._id}`, { method: 'PATCH', token });
      setHubs((prev) => prev.map((h) => (h._id === hub._id ? res.data : h)));
      const msg = `${hub.name} is now ${res.data.isOperational ? 'operational' : 'closed'}. Hub cache cleared.`;
      setMessage(msg);
      notify(msg);
    } catch (err) {
      if (err.status === 401) return unauthorized();
      setMessage(err.message);
      notify(err.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const advance = async (parcel) => {
    setBusy(parcel._id);
    setMessage('');
    try {
      const res = await api(`/parcels/${parcel._id}/status`, { method: 'PATCH', token });
      setParcels((prev) =>
        prev.map((p) =>
          p._id === parcel._id ? { ...p, status: res.data.status, updatedAt: res.data.updatedAt } : p
        )
      );
      if (selectedParcel?._id === parcel._id) {
        setSelectedParcel((prev) => ({ ...prev, status: res.data.status, updatedAt: res.data.updatedAt }));
      }
      notify(`${parcel.trackingId} marked ${res.data.status}`);
    } catch (err) {
      if (err.status === 401) return unauthorized();
      setMessage(err.message);
      notify(err.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  // Derived operations KPIs
  const active = parcels.filter((p) => p.status !== 'delivered' && p.status !== 'cancelled');
  const closed = parcels.filter((p) => p.status === 'delivered' || p.status === 'cancelled');
  const pendingDispatch = parcels.filter((p) => p.status === 'booked');
  const inTransitCount = parcels.filter((p) => p.status === 'in-transit').length;
  const outForDeliveryCount = parcels.filter((p) => p.status === 'out-for-delivery').length;
  const deliveredCount = parcels.filter((p) => p.status === 'delivered').length;
  const cancelledCount = parcels.filter((p) => p.status === 'cancelled').length;
  const nonCancelledCount = parcels.length - cancelledCount;
  const completionRate = nonCancelledCount > 0 ? Math.round((deliveredCount / nonCancelledCount) * 100) : null;

  const operationalHubs = hubs.filter((h) => h.isOperational).length;
  const maintenanceHubs = hubs.length - operationalHubs;

  // Ordered queue (active parcels first, then closed) filtered by search & queueFilter
  const orderedQueue = [...active, ...closed];
  const q = search.trim().toLowerCase();
  const visibleQueue = orderedQueue.filter((p) => {
    const matchesStatus =
      queueFilter === 'All'
        ? true
        : queueFilter === 'Active'
          ? p.status !== 'delivered' && p.status !== 'cancelled'
          : p.status === queueFilter;
    const matchesQuery =
      !q ||
      p.trackingId.toLowerCase().includes(q) ||
      p.destinationCity.toLowerCase().includes(q) ||
      (p.customerId?.name || '').toLowerCase().includes(q) ||
      (p.customerId?.email || '').toLowerCase().includes(q) ||
      (p.originHubId?.name || '').toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const hasQueueFilters = queueFilter !== 'All' || q !== '';

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">
            <span className="eyebrow__dot" />
            Operations Command
          </span>
          <h1>Agent panel</h1>
          <p className="lede">
            Monitor active dispatch workload, advance parcel transit milestones, and manage hub operational availability.
          </p>
        </div>
        <div className="page-head__actions">
          <button type="button" className="btn btn--ghost btn--sm" onClick={refreshAll} disabled={loading}>
            <RefreshIcon size={15} />
            Refresh queue
          </button>
        </div>
      </div>

      {loading && <AgentDashboardSkeleton label="Loading agent data…" />}

      {error && (
        <div className="alert alert--error" role="alert">
          <div className="alert__body">
            <span className="alert__icon"><AlertCircleIcon size={18} /></span>
            <span>{error}</span>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={refreshAll}>Retry</button>
        </div>
      )}

      {message && (
        <div className="alert alert--info" role="status">
          <div className="alert__body">
            <span>{message}</span>
          </div>
          <button type="button" className="icon-btn" onClick={() => setMessage('')} aria-label="Dismiss message">
            <XIcon size={14} />
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          {/* 4 Operations KPI Cards */}
          <section className="stats-grid" aria-label="Operations overview">
            <div className="stat-card stat-card--featured stat-card--accent">
              <div>
                <span className="stat-card__label">Active Shipments</span>
                <div className="stat-card__value">{active.length}</div>
                <div className="stat-card__sub">
                  {inTransitCount} in transit · {outForDeliveryCount} out for delivery
                </div>
              </div>
              <span className="stat-card__icon"><TruckIcon size={18} /></span>
            </div>

            <div className="stat-card stat-card--warn">
              <div>
                <span className="stat-card__label">Pending Dispatch</span>
                <div className="stat-card__value">{pendingDispatch.length}</div>
                <div className="stat-card__sub">Booked, awaiting first hub scan</div>
              </div>
              <span className="stat-card__icon"><ClockIcon size={18} /></span>
            </div>

            <div className="stat-card">
              <div>
                <span className="stat-card__label">Operational Hubs</span>
                <div className="stat-card__value">{operationalHubs} / {hubs.length}</div>
                <div className="stat-card__sub">
                  {maintenanceHubs === 0 ? 'All hubs accepting bookings' : `${maintenanceHubs} hub in maintenance`}
                </div>
              </div>
              <span className="stat-card__icon"><BuildingIcon size={18} /></span>
            </div>

            <div className="stat-card">
              <div>
                <span className="stat-card__label">Delivery Completion</span>
                <div className="stat-card__value">{completionRate === null ? '—' : `${completionRate}%`}</div>
                <div className="stat-card__sub">
                  {deliveredCount} delivered · {cancelledCount} cancelled
                </div>
              </div>
              <span className="stat-card__icon"><ActivityIcon size={18} /></span>
            </div>
          </section>

          {/* Hub Management Cards */}
          <section className="panel" aria-labelledby="hubs-h">
            <div className="panel__head">
              <div>
                <h2 id="hubs-h">Hub Management</h2>
                <p className="panel__sub">
                  Toggle hub availability to pause or resume customer bookings. Changes invalidate the hub cache immediately.
                </p>
              </div>
              {cacheState && (
                <span
                  className={`cache cache--${cacheState.toLowerCase()}`}
                  title="Value of the X-Cache header on GET /hubs"
                >
                  hub list served from {cacheState === 'HIT' ? 'cache' : 'database'} ({cacheState})
                </span>
              )}
            </div>

            <ul className="hubs-grid">
              {hubs.map((h) => (
                <li
                  key={h._id}
                  className={`hub-card ${h.isOperational ? 'hub-card--operational' : 'hub-card--maintenance'}`}
                >
                  <div className="hub-card__top">
                    <div>
                      <div className="hub-card__name">{h.name}</div>
                      <div className="hub-card__loc">
                        {h.city} · <span className="mono">{h.pincode}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`switch ${h.isOperational ? 'is-on' : ''}`}
                      role="switch"
                      aria-checked={h.isOperational}
                      aria-label={`${h.name} operational`}
                      disabled={busy === h._id}
                      onClick={() => toggleHub(h)}
                    >
                      <span />
                    </button>
                  </div>

                  <div className="hub-card__foot">
                    <span className={`hub-status ${h.isOperational ? 'hub-status--on' : 'hub-status--off'}`}>
                      {h.isOperational ? <CheckCircleIcon size={13} /> : <AlertCircleIcon size={13} />}
                      <span>{h.isOperational ? 'Operational' : 'Maintenance'}</span>
                    </span>
                    <span className="muted" style={{ fontSize: '0.78rem' }}>
                      {h.isOperational ? 'Accepting bookings' : 'Closed for bookings'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Parcel Status Queue */}
          <section className="panel" aria-labelledby="q-h">
            <div className="panel__head">
              <div>
                <h2 id="q-h">Parcel Status Queue</h2>
                <p className="panel__sub">
                  {active.length} active to advance · {closed.length} finished ({deliveredCount} delivered, {cancelledCount} cancelled)
                </p>
              </div>
            </div>

            <div className="toolbar" style={{ marginBottom: '1rem', background: 'var(--card-muted)' }}>
              <div className="toolbar__search">
                <label htmlFor="agent-queue-search" className="sr-only">Search parcel queue</label>
                <div className="input-icon-wrap">
                  <span className="input-icon-wrap__icon"><SearchIcon size={15} /></span>
                  <input
                    id="agent-queue-search"
                    className="input"
                    placeholder="Search tracking ID, customer, or city…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <button
                      type="button"
                      className="input-icon-wrap__clear"
                      aria-label="Clear queue search"
                      onClick={() => setSearch('')}
                    >
                      <XIcon size={14} />
                    </button>
                  )}
                </div>
              </div>

              <div className="toolbar__filters">
                <div className="filter-pills" aria-label="Filter queue by status">
                  {QUEUE_FILTERS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={`filter-pill ${queueFilter === f ? 'is-active' : ''}`}
                      onClick={() => setQueueFilter(f)}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                {hasQueueFilters && (
                  <button
                    type="button"
                    className="btn btn--subtle btn--sm"
                    onClick={() => { setQueueFilter('All'); setSearch(''); }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>

            {parcels.length === 0 ? (
              <div className="empty">
                <span className="empty__icon"><PackageIcon size={22} /></span>
                <h3>Queue is empty</h3>
                <p className="muted">No parcels have been booked yet.</p>
              </div>
            ) : visibleQueue.length === 0 ? (
              <div className="empty">
                <span className="empty__icon"><SearchIcon size={20} /></span>
                <h3>No matching parcels</h3>
                <p className="muted">No parcels match the current queue search or status filter.</p>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => { setQueueFilter('All'); setSearch(''); }}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Tracking ID</th>
                      <th>Route</th>
                      <th>Customer</th>
                      <th>Service</th>
                      <th>Charge</th>
                      <th>Status</th>
                      <th>Status Update</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleQueue.map((p) => {
                      const idx = FLOW.indexOf(p.status);
                      const next = idx > -1 && idx < FLOW.length - 1 ? FLOW[idx + 1] : null;
                      return (
                        <tr key={p._id}>
                          <td>
                            <button
                              type="button"
                              className="table__tracking-btn"
                              onClick={() => setSelectedParcel(p)}
                              title="Inspect parcel details"
                            >
                              {p.trackingId}
                            </button>
                          </td>
                          <td>
                            <div className="table__route">
                              <span className="muted">{p.originHubId?.city || p.originHubId?.name || 'Hub'}</span>
                              <ArrowRightIcon size={13} />
                              <strong>{p.destinationCity}</strong>
                            </div>
                          </td>
                          <td>
                            <div>{p.customerId?.name || 'Customer'}</div>
                            <div className="muted" style={{ fontSize: '0.8rem' }}>{p.customerId?.email}</div>
                          </td>
                          <td>
                            <ServiceBadge serviceType={p.serviceType} />
                          </td>
                          <td className="tabular" style={{ fontWeight: 600 }}>{rupees(p.charge)}</td>
                          <td>
                            <StatusBadge status={p.status} />
                          </td>
                          <td>
                            {next ? (
                              <button
                                type="button"
                                className="btn btn--primary btn--sm"
                                disabled={busy === p._id}
                                onClick={() => advance(p)}
                              >
                                {busy === p._id ? 'Updating…' : `Mark ${next}`}
                              </button>
                            ) : (
                              <span className="muted">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {selectedParcel && (
        <ParcelDetailDrawer
          parcel={selectedParcel}
          onClose={() => setSelectedParcel(null)}
        />
      )}
    </div>
  );
}
