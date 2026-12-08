import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ParcelCard from '../components/ParcelCard.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ParcelDetailDrawer from '../components/ParcelDetailDrawer.jsx';
import { ParcelGridSkeleton, StatCardsSkeleton } from '../components/Skeleton.jsx';
import {
  AlertCircleIcon,
  CheckCircleIcon,
  ClockIcon,
  PackageIcon,
  RefreshIcon,
  SearchIcon,
  TruckIcon,
  XIcon,
} from '../components/Icons.jsx';

const FILTERS = ['All', 'booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled'];

export default function MyParcelsPage() {
  const { token, customer, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [pendingCancel, setPendingCancel] = useState(null);
  const [selectedParcel, setSelectedParcel] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [notice, setNotice] = useState('');

  const handleUnauthorized = useCallback(() => {
    logout();
    navigate('/', { replace: true });
  }, [logout, navigate]);

  const loadParcels = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api('/parcels/my', { token });
      setParcels(res.data);
    } catch (err) {
      if (err.status === 401) return handleUnauthorized();
      setError('Unable to load your parcels. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [token, handleUnauthorized]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api('/parcels/my', { token });
        if (!cancelled) setParcels(res.data);
      } catch (err) {
        if (cancelled) return;
        if (err.status === 401) return handleUnauthorized();
        setError('Unable to load your parcels. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, handleUnauthorized]);

  // Derived dashboard metrics (never stored redundantly in state)
  const totalCount = parcels.length;
  const inTransitCount = parcels.filter((p) => p.status === 'in-transit' || p.status === 'out-for-delivery').length;
  const deliveredCount = parcels.filter((p) => p.status === 'delivered').length;
  const pendingCount = parcels.filter((p) => p.status === 'booked').length;

  // Client-side search & status filtering with zero extra API calls
  const query = search.trim().toLowerCase();
  const visible = parcels.filter((p) => {
    const matchesStatus = filter === 'All' || p.status === filter;
    const matchesSearch =
      !query ||
      p.trackingId.toLowerCase().includes(query) ||
      p.destinationCity.toLowerCase().includes(query) ||
      (p.originHubId?.name || '').toLowerCase().includes(query);
    return matchesStatus && matchesSearch;
  });

  const hasActiveFilters = filter !== 'All' || query !== '';
  const clearFilters = () => {
    setFilter('All');
    setSearch('');
  };

  const requestCancel = (trackingId) => {
    setPendingCancel(parcels.find((p) => p.trackingId === trackingId) || null);
  };

  const confirmCancel = async () => {
    const target = pendingCancel;
    setPendingCancel(null);
    setCancellingId(target._id);
    setNotice('');
    try {
      const res = await api(`/parcels/${target._id}/cancel`, { method: 'PATCH', token });
      setParcels((prev) => prev.map((p) => (p._id === res.data._id ? res.data : p)));
      if (selectedParcel?._id === res.data._id) setSelectedParcel(res.data);
      const msg = `${target.trackingId} was cancelled.`;
      setNotice(msg);
      notify(msg);
    } catch (err) {
      if (err.status === 401) return handleUnauthorized();
      const errMsg = `Could not cancel ${target.trackingId}: ${err.message}`;
      setNotice(errMsg);
      notify(errMsg, 'error');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div>
      {/* Welcome Header */}
      <div className="page-head">
        <div>
          <span className="eyebrow">
            <span className="eyebrow__dot" />
            Customer Dashboard
          </span>
          <h1>My parcels</h1>
          <p className="lede">
            Welcome back{customer?.name ? `, ${customer.name}` : ''}. Track active dispatches, inspect timelines, or cancel bookings before pickup.
          </p>
        </div>
        <div className="page-head__actions">
          <button type="button" className="btn btn--ghost btn--sm" onClick={loadParcels} disabled={loading}>
            <RefreshIcon size={15} />
            Refresh
          </button>
          <Link className="btn btn--primary" to="/book">
            Book a parcel
          </Link>
        </div>
      </div>

      {/* Shipment Summary Cards */}
      {loading ? (
        <StatCardsSkeleton count={4} />
      ) : !error && (
        <section className="stats-grid" aria-label="Shipment summary">
          <div className="stat-card stat-card--featured">
            <div>
              <span className="stat-card__label">Total Parcels</span>
              <div className="stat-card__value">{totalCount}</div>
              <div className="stat-card__sub">All-time bookings</div>
            </div>
            <span className="stat-card__icon"><PackageIcon size={18} /></span>
          </div>

          <div className="stat-card stat-card--accent">
            <div>
              <span className="stat-card__label">In Transit</span>
              <div className="stat-card__value">{inTransitCount}</div>
              <div className="stat-card__sub">Active route &amp; delivery</div>
            </div>
            <span className="stat-card__icon"><TruckIcon size={18} /></span>
          </div>

          <div className="stat-card">
            <div>
              <span className="stat-card__label">Delivered</span>
              <div className="stat-card__value">{deliveredCount}</div>
              <div className="stat-card__sub">Completed shipments</div>
            </div>
            <span className="stat-card__icon"><CheckCircleIcon size={18} /></span>
          </div>

          <div className="stat-card stat-card--warn">
            <div>
              <span className="stat-card__label">Pending Bookings</span>
              <div className="stat-card__value">{pendingCount}</div>
              <div className="stat-card__sub">Awaiting hub pickup</div>
            </div>
            <span className="stat-card__icon"><ClockIcon size={18} /></span>
          </div>
        </section>
      )}

      {/* Search & Filter Toolbar */}
      <section className="toolbar" aria-label="Search and filter parcels">
        <div className="toolbar__search">
          <label htmlFor="parcel-search" className="sr-only">Search parcels by tracking ID or city</label>
          <div className="input-icon-wrap">
            <span className="input-icon-wrap__icon"><SearchIcon size={16} /></span>
            <input
              id="parcel-search"
              className="input"
              placeholder="Search tracking ID or city…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              disabled={loading || !!error}
            />
            {search && (
              <button
                type="button"
                className="input-icon-wrap__clear"
                aria-label="Clear search"
                onClick={() => setSearch('')}
              >
                <XIcon size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="toolbar__filters">
          <div className="filter-pills" aria-label="Quick status filters">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                className={`filter-pill ${filter === f ? 'is-active' : ''}`}
                onClick={() => setFilter(f)}
                disabled={loading || !!error}
              >
                {f}
              </button>
            ))}
          </div>

          <label className="filter">
            <span>Status</span>
            <select
              className="input"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              disabled={loading || !!error}
            >
              {FILTERS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </label>

          {hasActiveFilters && (
            <button type="button" className="btn btn--subtle btn--sm" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      </section>

      {notice && (
        <div className="alert alert--info" role="status">
          <div className="alert__body">
            <span>{notice}</span>
          </div>
          <button type="button" className="icon-btn" onClick={() => setNotice('')} aria-label="Dismiss message">
            <XIcon size={14} />
          </button>
        </div>
      )}

      {loading && <ParcelGridSkeleton count={3} label="Loading your parcels…" />}

      {error && (
        <div className="alert alert--error" role="alert">
          <div className="alert__body">
            <span className="alert__icon"><AlertCircleIcon size={18} /></span>
            <span>{error}</span>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={loadParcels}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && parcels.length === 0 && (
        <div className="empty">
          <span className="empty__icon"><PackageIcon size={22} /></span>
          <h3>No shipments yet</h3>
          <p className="muted">You have not booked any parcels yet.</p>
          <Link className="btn btn--primary" to="/book">Book your first parcel</Link>
        </div>
      )}

      {!loading && !error && parcels.length > 0 && visible.length === 0 && (
        <div className="empty">
          <span className="empty__icon"><SearchIcon size={20} /></span>
          <h3>No matching parcels</h3>
          <p className="muted">
            {filter !== 'All' && !query
              ? `No parcels with status “${filter}”.`
              : 'No parcels matched your current search and filter criteria.'}
          </p>
          <button type="button" className="btn btn--ghost" onClick={clearFilters}>
            {filter !== 'All' && !query ? 'Show all' : 'Clear filters'}
          </button>
        </div>
      )}

      {!loading && !error && visible.length > 0 && (
        <div className="grid grid--staggered">
          {visible.map((p) => (
            <ParcelCard
              key={p._id}
              trackingId={p.trackingId}
              destinationCity={p.destinationCity}
              weightKg={p.weightKg}
              serviceType={p.serviceType}
              status={p.status}
              charge={p.charge}
              origin={p.originHubId ? `${p.originHubId.name}` : undefined}
              createdAt={p.createdAt}
              busy={cancellingId === p._id}
              onCancel={requestCancel}
              onInspect={() => setSelectedParcel(p)}
            />
          ))}
        </div>
      )}

      {selectedParcel && (
        <ParcelDetailDrawer
          parcel={selectedParcel}
          onClose={() => setSelectedParcel(null)}
          onCancel={(trackingId) => {
            setSelectedParcel(null);
            requestCancel(trackingId);
          }}
          busy={cancellingId === selectedParcel._id}
        />
      )}

      {pendingCancel && (
        <ConfirmDialog
          title="Cancel this parcel?"
          confirmLabel="Cancel parcel"
          onConfirm={confirmCancel}
          onClose={() => setPendingCancel(null)}
        >
          {pendingCancel.trackingId} to {pendingCancel.destinationCity} has not left the hub yet, so it can be cancelled. This cannot be undone.
        </ConfirmDialog>
      )}
    </div>
  );
}
