import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../api.js';
import { useToast } from '../context/ToastContext.jsx';
import ProgressTrack from '../components/ProgressTrack.jsx';
import { DeliveryJourneyArc } from '../components/RouteRibbon.jsx';
import { ServiceBadge, StatusBadge } from '../components/StatusBadge.jsx';
import { TrackingSkeleton } from '../components/Skeleton.jsx';
import { buildDeliveryTimeline, formatDateTime, getEstimatedDelivery } from '../utils/parcelMeta.js';
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  MapPinIcon,
  PackageIcon,
  SearchIcon,
  XIcon,
} from '../components/Icons.jsx';

export default function TrackParcelPage() {
  const { trackingId: paramId } = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [query, setQuery] = useState(paramId || '');
  const [parcel, setParcel] = useState(null);
  const [loading, setLoading] = useState(Boolean(paramId));
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const fetchParcel = useCallback(async (id) => {
    const clean = id.trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    setParcel(null);
    try {
      const res = await api(`/parcels/track/${encodeURIComponent(clean)}`);
      setParcel(res.data);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? `No parcel found with tracking ID "${clean}". Check the ID and try again.`
          : err.message
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (paramId) {
      setQuery(paramId);
      fetchParcel(paramId);
    }
  }, [paramId, fetchParcel]);

  const onSubmit = (e) => {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) return;
    if (clean !== paramId) {
      navigate(`/track/${encodeURIComponent(clean)}`);
    } else {
      fetchParcel(clean);
    }
  };

  const handleCopy = async () => {
    if (!parcel) return;
    try {
      await navigator.clipboard.writeText(parcel.trackingId);
      setCopied(true);
      notify(`Copied ${parcel.trackingId} to clipboard`);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  };

  const timeline = parcel ? buildDeliveryTimeline(parcel) : [];
  const originLabel = parcel?.originHub
    ? `${parcel.originHub.name}, ${parcel.originHub.city}`
    : 'Regional hub';

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">
            <span className="eyebrow__dot" />
            Live Shipment Journey
          </span>
          <h1>Track a parcel</h1>
          <p className="lede">
            Follow your shipment’s route between regional hubs with live status milestones, transit metadata, and delivery timeline.
          </p>
        </div>
        <div className="page-head__actions">
          <Link className="btn btn--ghost btn--sm" to="/my-parcels">
            My parcels
          </Link>
        </div>
      </div>

      <section className="track-search-bar" aria-label="Tracking search">
        <form className="track-search-bar__form" onSubmit={onSubmit}>
          <label htmlFor="track-page-input" className="sr-only">Tracking ID</label>
          <div className="input-icon-wrap" style={{ flex: 1 }}>
            <span className="input-icon-wrap__icon"><SearchIcon size={17} /></span>
            <input
              id="track-page-input"
              className="input input--mono"
              placeholder="Enter tracking ID (e.g. SP17967173406521234)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                className="input-icon-wrap__clear"
                aria-label="Clear tracking ID"
                onClick={() => { setQuery(''); setError(''); setParcel(null); navigate('/track'); }}
              >
                <XIcon size={15} />
              </button>
            )}
          </div>
          <button className="btn btn--primary" disabled={loading || !query.trim()}>
            {loading ? 'Searching…' : 'Track parcel'}
          </button>
        </form>
      </section>

      {loading && <TrackingSkeleton />}

      {!loading && error && (
        <div className="alert alert--error" role="alert">
          <div className="alert__body">
            <span className="alert__icon"><AlertCircleIcon size={18} /></span>
            <div>
              <strong>Tracking lookup failed</strong>
              <p style={{ marginTop: '0.2rem' }}>{error}</p>
            </div>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => fetchParcel(query)}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && !parcel && (
        <div className="empty">
          <span className="empty__icon"><PackageIcon size={22} /></span>
          <h3>Ready to track</h3>
          <p className="muted" style={{ maxWidth: '46ch' }}>
            Paste your SwiftParcel tracking ID above to reveal the flowing route visualization, parcel specifications, and chronological delivery timeline.
          </p>
        </div>
      )}

      {!loading && parcel && (
        <>
          {/* Deep Forest Tracking Journey Hero */}
          <section className="track-journey-hero" aria-labelledby="overview-id">
            <div className="track-journey-hero__top">
              <div>
                <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--sage)', fontWeight: 700 }}>
                  Tracking Number
                </span>
                <div className="track-overview__id-row">
                  <h2 id="overview-id" className="track-overview__id mono">{parcel.trackingId}</h2>
                  <button
                    type="button"
                    className={`icon-btn ${copied ? 'is-copied' : ''}`}
                    onClick={handleCopy}
                    aria-label="Copy tracking ID"
                  >
                    {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                    <span>{copied ? 'Copied' : 'Copy ID'}</span>
                  </button>
                  <ServiceBadge serviceType={parcel.serviceType} />
                </div>
              </div>

              <div className="track-overview__meta">
                <div className="track-overview__meta-item">
                  <span>Destination</span>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <MapPinIcon size={15} />
                    {parcel.destinationCity}
                  </strong>
                </div>
                <div className="track-overview__meta-item">
                  <span>Estimated Delivery</span>
                  <strong style={{ color: 'var(--lime)' }}>{getEstimatedDelivery(parcel)}</strong>
                </div>
                <div className="track-overview__meta-item">
                  <span>Current Status</span>
                  <div style={{ marginTop: '0.24rem' }}>
                    <StatusBadge status={parcel.status} />
                  </div>
                </div>
              </div>
            </div>

            <DeliveryJourneyArc
              status={parcel.status}
              originCity={parcel.originHub?.city || 'Origin Hub'}
              destinationCity={parcel.destinationCity}
            />
          </section>

          {/* Overlapping Frosted Progress Tracker */}
          <div className="track-progress-float">
            <ProgressTrack status={parcel.status} variant="detailed" />
          </div>

          {/* Two-Column Details & Timeline */}
          <div className="track-columns">
            <section className="detail-card" aria-labelledby="parcel-details-h">
              <h2 id="parcel-details-h">Parcel Details</h2>
              <dl className="kv-list">
                <div className="kv-list__row">
                  <dt>Tracking ID</dt>
                  <dd className="mono">{parcel.trackingId}</dd>
                </div>
                <div className="kv-list__row">
                  <dt>Origin hub</dt>
                  <dd>{originLabel}</dd>
                </div>
                <div className="kv-list__row">
                  <dt>Route</dt>
                  <dd style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span>{parcel.originHub?.city || 'Origin'}</span>
                    <ArrowRightIcon size={14} />
                    <span>{parcel.destinationCity}</span>
                  </dd>
                </div>
                <div className="kv-list__row">
                  <dt>Service type</dt>
                  <dd style={{ textTransform: 'capitalize' }}>{parcel.serviceType}</dd>
                </div>
                <div className="kv-list__row">
                  <dt>Booked on</dt>
                  <dd>{formatDateTime(parcel.createdAt)}</dd>
                </div>
                <div className="kv-list__row">
                  <dt>Last scan</dt>
                  <dd>{formatDateTime(parcel.updatedAt)}</dd>
                </div>
                <div className="kv-list__row">
                  <dt>Estimated delivery</dt>
                  <dd>{getEstimatedDelivery(parcel)}</dd>
                </div>
              </dl>
            </section>

            <section className="detail-card" aria-labelledby="timeline-h">
              <h2 id="timeline-h">Chronological Delivery Timeline</h2>
              <ol className="timeline">
                {timeline.map((item) => (
                  <li key={item.key} className={`timeline__item is-${item.state}`}>
                    <span className="timeline__dot" aria-hidden="true">
                      {item.state === 'done' && <CheckIcon size={13} />}
                    </span>
                    <div>
                      <div className="timeline__title">{item.title}</div>
                      <div className="timeline__desc">{item.description}</div>
                      <div className="timeline__time">{item.time}</div>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
