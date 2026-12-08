import { useState } from 'react';
import { Link } from 'react-router-dom';
import ProgressTrack from './ProgressTrack.jsx';
import { ServiceBadge, StatusBadge } from './StatusBadge.jsx';
import { STATUS_COLORS } from '../utils/parcelMeta.js';
import { rupees } from '../utils/charge.js';
import { CheckIcon, CopyIcon, EyeIcon, MapPinIcon } from './Icons.jsx';
import { useToast } from '../context/ToastContext.jsx';

/**
 * Presentational parcel card with quick copy, detail drawer trigger, tracking link,
 * and cancellation only when status === 'booked'.
 */
export default function ParcelCard({
  trackingId,
  destinationCity,
  weightKg,
  serviceType,
  status,
  charge,
  onCancel,
  onInspect,
  origin,
  createdAt,
  busy = false,
}) {
  const colors = STATUS_COLORS[status] || STATUS_COLORS.cancelled;
  const [copied, setCopied] = useState(false);
  const { notify } = useToast();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(trackingId);
      setCopied(true);
      notify(`Copied ${trackingId} to clipboard`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <article className="parcel" style={{ '--stripe': colors.dot }}>
      <header className="parcel__head">
        <div className="parcel__id-group">
          <span className="mono parcel__id" title={trackingId}>{trackingId}</span>
          <button
            type="button"
            className={`icon-btn ${copied ? 'is-copied' : ''}`}
            onClick={handleCopy}
            aria-label={`Copy tracking ID ${trackingId}`}
            title="Copy tracking ID"
          >
            {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
          </button>
        </div>
        <StatusBadge status={status} />
      </header>

      <div className="parcel__route">
        <h3>{destinationCity}</h3>
        {serviceType === 'express' && <ServiceBadge serviceType={serviceType} />}
      </div>
      <p className="parcel__sub">
        <MapPinIcon size={13} />
        <span>
          {origin ? `From ${origin}` : 'Regional hub network'}
          {createdAt ? ` · booked ${new Date(createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}
        </span>
      </p>

      <ProgressTrack status={status} />

      <dl className="parcel__facts">
        <div>
          <dt>Weight</dt>
          <dd>{weightKg} kg</dd>
        </div>
        <div>
          <dt>Service</dt>
          <dd>{serviceType}</dd>
        </div>
        <div>
          <dt>Charge</dt>
          <dd>{rupees(charge)}</dd>
        </div>
      </dl>

      <footer className="parcel__foot">
        <div className="parcel__foot-actions">
          {onInspect && (
            <button type="button" className="btn btn--subtle btn--sm" onClick={onInspect}>
              <EyeIcon size={14} />
              Details
            </button>
          )}
          <Link className="btn btn--subtle btn--sm" to={`/track/${encodeURIComponent(trackingId)}`}>
            Track
          </Link>
        </div>
        {status === 'booked' && onCancel && (
          <button
            type="button"
            className="btn btn--danger btn--sm"
            disabled={busy}
            onClick={() => onCancel(trackingId)}
          >
            {busy ? 'Cancelling…' : 'Cancel'}
          </button>
        )}
      </footer>
    </article>
  );
}
