import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ProgressTrack from './ProgressTrack.jsx';
import { ServiceBadge, StatusBadge } from './StatusBadge.jsx';
import { buildDeliveryTimeline, formatDateTime, getEstimatedDelivery } from '../utils/parcelMeta.js';
import { rupees } from '../utils/charge.js';
import { ArrowRightIcon, CheckIcon, CopyIcon, XIcon } from './Icons.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function ParcelDetailDrawer({ parcel, onClose, onCancel, busy = false }) {
  const [copied, setCopied] = useState(false);
  const { notify } = useToast();

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!parcel) return null;

  const timeline = buildDeliveryTimeline(parcel);
  const originName = parcel.originHubId?.name || parcel.originHub?.name || 'Origin hub';
  const originCity = parcel.originHubId?.city || parcel.originHub?.city;

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(parcel.trackingId);
      setCopied(true);
      notify(`Copied ${parcel.trackingId}`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="drawer__head">
          <div>
            <span className="muted" style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Parcel Details
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginTop: '0.2rem', flexWrap: 'wrap' }}>
              <h2 id="drawer-title" className="mono" style={{ fontSize: '1.12rem' }}>{parcel.trackingId}</h2>
              <button
                type="button"
                className={`icon-btn ${copied ? 'is-copied' : ''}`}
                onClick={copyId}
                aria-label="Copy tracking ID"
              >
                {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close details">
            <XIcon size={17} />
          </button>
        </header>

        <div className="drawer__body">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <StatusBadge status={parcel.status} />
              <ServiceBadge serviceType={parcel.serviceType} />
            </div>
            <span className="muted" style={{ fontSize: '0.84rem' }}>{getEstimatedDelivery(parcel)}</span>
          </div>

          <div style={{ background: 'var(--card-muted)', border: '1px solid var(--line)', borderRadius: 'var(--radius-md)', padding: '1rem 1.1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, flexWrap: 'wrap' }}>
              <span>{originCity ? `${originName} (${originCity})` : originName}</span>
              <ArrowRightIcon size={15} />
              <span>{parcel.destinationCity}</span>
            </div>
            <ProgressTrack status={parcel.status} />
          </div>

          <section>
            <h3 style={{ fontSize: '0.95rem', marginBottom: '0.75rem' }}>Shipment Summary</h3>
            <dl className="kv-list">
              <div className="kv-list__row">
                <dt>Destination city</dt>
                <dd>{parcel.destinationCity}</dd>
              </div>
              <div className="kv-list__row">
                <dt>Origin hub</dt>
                <dd>{originCity ? `${originName}, ${originCity}` : originName}</dd>
              </div>
              {parcel.weightKg !== undefined && (
                <div className="kv-list__row">
                  <dt>Weight</dt>
                  <dd className="tabular">{parcel.weightKg} kg</dd>
                </div>
              )}
              {parcel.charge !== undefined && (
                <div className="kv-list__row">
                  <dt>Tariff charge</dt>
                  <dd className="tabular">{rupees(parcel.charge)}</dd>
                </div>
              )}
              {parcel.customerId?.name && (
                <div className="kv-list__row">
                  <dt>Customer</dt>
                  <dd>{parcel.customerId.name}</dd>
                </div>
              )}
              <div className="kv-list__row">
                <dt>Booked on</dt>
                <dd>{formatDateTime(parcel.createdAt)}</dd>
              </div>
              <div className="kv-list__row">
                <dt>Last updated</dt>
                <dd>{formatDateTime(parcel.updatedAt)}</dd>
              </div>
            </dl>
          </section>

          <section>
            <h3 style={{ fontSize: '0.95rem', marginBottom: '0.85rem' }}>Delivery Timeline</h3>
            <ol className="timeline">
              {timeline.map((step) => (
                <li key={step.key} className={`timeline__item is-${step.state}`}>
                  <span className="timeline__dot" aria-hidden="true">
                    {step.state === 'done' && <CheckIcon size={13} />}
                  </span>
                  <div>
                    <div className="timeline__title">{step.title}</div>
                    <div className="timeline__desc">{step.description}</div>
                    <div className="timeline__time">{step.time}</div>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <footer className="drawer__foot">
          <Link className="btn btn--ghost btn--sm" to={`/track/${encodeURIComponent(parcel.trackingId)}`} onClick={onClose}>
            Open full tracking view
          </Link>
          {parcel.status === 'booked' && onCancel && (
            <button
              type="button"
              className="btn btn--danger btn--sm"
              disabled={busy}
              onClick={() => onCancel(parcel.trackingId)}
            >
              {busy ? 'Cancelling…' : 'Cancel parcel'}
            </button>
          )}
        </footer>
      </aside>
    </div>
  );
}
