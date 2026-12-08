import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { calculateCharge, MAX_KG, MIN_KG, rupees } from '../utils/charge.js';
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  CheckIcon,
  CopyIcon,
  MapPinIcon,
  PackageIcon,
  ZapIcon,
} from '../components/Icons.jsx';

const POPULAR_CITIES = ['Pune', 'Mumbai', 'Nashik', 'Surat', 'Vadodara', 'Ahmedabad'];
const WEIGHT_PRESETS = ['0.5', '1', '2', '5', '10'];

export default function BookParcelPage() {
  const { token, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [hubsError, setHubsError] = useState('');

  // Controlled inputs
  const [originHubId, setOriginHubId] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [serviceType, setServiceType] = useState('standard');

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState([]);
  const [booked, setBooked] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api('/hubs')
      .then((res) => {
        if (!cancelled) setHubs(res.data);
      })
      .catch(() => {
        if (!cancelled) setHubsError('Unable to load hubs. Please refresh the page.');
      })
      .finally(() => {
        if (!cancelled) setHubsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Derived during render
  const w = parseFloat(weightKg);
  const weightValid = Number.isFinite(w) && w >= MIN_KG && w <= MAX_KG;
  const estimate = weightValid ? calculateCharge(w, serviceType) : null;
  const baseCharge = weightValid ? Math.round(50 + 20 * w) : null;
  const expressSurcharge = weightValid && serviceType === 'express' ? estimate - baseCharge : 0;
  const selectedHub = hubs.find((h) => h._id === originHubId) || null;
  const operationalHubsCount = hubs.filter((h) => h.isOperational).length;

  const onSubmit = async (e) => {
    e.preventDefault();
    const problems = [];
    if (!originHubId) problems.push('Choose an origin hub.');
    if (!destinationCity.trim()) problems.push('Enter a destination city.');
    if (!weightValid) problems.push(`Weight must be between ${MIN_KG} and ${MAX_KG} kg.`);
    if (problems.length) return setErrors(problems);

    setErrors([]);
    setSubmitting(true);
    try {
      const res = await api('/parcels', {
        method: 'POST',
        token,
        body: {
          originHubId,
          destinationCity: destinationCity.trim(),
          weightKg: w,
          serviceType,
        },
      });
      setBooked(res.data);
      notify(`Parcel ${res.data.trackingId} booked successfully!`);
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setErrors(err.details?.length ? err.details : [err.message]);
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setBooked(null);
    setOriginHubId('');
    setDestinationCity('');
    setWeightKg('');
    setServiceType('standard');
    setCopied(false);
    setErrors([]);
  };

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(booked.trackingId);
      setCopied(true);
      notify(`Copied ${booked.trackingId} to clipboard`);
    } catch {
      /* clipboard blocked */
    }
  };

  if (booked) {
    return (
      <section className="receipt" aria-live="polite">
        <span className="receipt__badge">
          <CheckCircleIcon size={16} />
          Booking Confirmed
        </span>
        <div>
          <h1>Parcel booked</h1>
          <p className="lede">
            Keep this tracking ID. Anyone can use it on the tracker to follow this parcel from hub pickup to delivery.
          </p>
        </div>

        <div className="receipt__id-box">
          <p className="receipt__id mono" data-testid="tracking-id">{booked.trackingId}</p>
          <button type="button" className={`btn btn--ghost btn--sm`} onClick={copyId}>
            {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
            <span>{copied ? 'Copied' : 'Copy tracking ID'}</span>
          </button>
        </div>

        <dl className="receipt__meta">
          <div>
            <dt>Destination</dt>
            <dd>{booked.destinationCity}</dd>
          </div>
          <div>
            <dt>Weight</dt>
            <dd className="tabular">{booked.weightKg} kg</dd>
          </div>
          <div>
            <dt>Service</dt>
            <dd style={{ textTransform: 'capitalize' }}>{booked.serviceType}</dd>
          </div>
          <div>
            <dt>Total Charge</dt>
            <dd className="tabular">{rupees(booked.charge)}</dd>
          </div>
        </dl>

        <div className="receipt__row">
          <Link className="btn btn--primary" to="/my-parcels">View my parcels</Link>
          <Link className="btn btn--ghost" to={`/track/${encodeURIComponent(booked.trackingId)}`}>
            Track parcel
          </Link>
          <button type="button" className="btn btn--subtle" onClick={reset}>Book another</button>
        </div>
      </section>
    );
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">
            <span className="eyebrow__dot" />
            New Shipment Dispatch
          </span>
          <h1>Book a parcel</h1>
          <p className="lede">
            Choose an operational origin hub, destination city, and weight. Your tariff updates live on the right.
          </p>
        </div>
        <div className="page-head__actions">
          <Link className="btn btn--ghost btn--sm" to="/my-parcels">My parcels</Link>
        </div>
      </div>

      <div className="book">
        {/* Left: Booking Form */}
        <form className="book__form" onSubmit={onSubmit} noValidate>
          <h2 className="book__section-title">
            <PackageIcon size={18} />
            Shipment Details
          </h2>

          <label className="field">
            <span>
              Origin hub {!hubsLoading && !hubsError && <em>({operationalHubsCount} operational)</em>}
            </span>
            <select
              className="input"
              value={originHubId}
              onChange={(e) => setOriginHubId(e.target.value)}
              disabled={hubsLoading}
              required
            >
              <option value="">{hubsLoading ? 'Loading hubs…' : 'Select a hub'}</option>
              {hubs.map((h) => (
                <option key={h._id} value={h._id} disabled={!h.isOperational}>
                  {h.name}, {h.city} ({h.pincode}){h.isOperational ? '' : ' - closed'}
                </option>
              ))}
            </select>
            {hubsError && (
              <small className="field__error">
                <AlertCircleIcon size={13} /> {hubsError}
              </small>
            )}
          </label>

          <div className="field">
            <label htmlFor="dest-city" style={{ display: 'block', fontWeight: 600, fontSize: '0.88rem', color: 'var(--ink-2)', marginBottom: '0.38rem' }}>
              Destination city
            </label>
            <input
              id="dest-city"
              className="input"
              value={destinationCity}
              onChange={(e) => setDestinationCity(e.target.value)}
              placeholder="e.g. Pune"
            />
            <div className="quick-chips" aria-label="Popular destination cities">
              {POPULAR_CITIES.map((city) => (
                <button
                  key={city}
                  type="button"
                  className={`chip-btn ${destinationCity.trim().toLowerCase() === city.toLowerCase() ? 'is-active' : ''}`}
                  onClick={() => setDestinationCity(city)}
                >
                  {city}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="weight-kg" style={{ display: 'block', fontWeight: 600, fontSize: '0.88rem', color: 'var(--ink-2)', marginBottom: '0.38rem' }}>
              Weight (kg)
            </label>
            <input
              id="weight-kg"
              className="input input--mono"
              type="number"
              inputMode="decimal"
              step="0.1"
              min={MIN_KG}
              max={MAX_KG}
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="0.1 to 30"
            />
            <div className="quick-chips" aria-label="Quick weight presets">
              {WEIGHT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`chip-btn ${weightKg === preset ? 'is-active' : ''}`}
                  onClick={() => setWeightKg(preset)}
                >
                  {preset} kg
                </button>
              ))}
            </div>
            <div className="weight-meter" aria-hidden="true">
              <div
                className="weight-meter__fill"
                style={{ width: `${weightValid ? Math.min(100, (w / MAX_KG) * 100) : 0}%` }}
              />
            </div>
            {weightKg !== '' && !weightValid && (
              <small className="field__error">Weight must be between {MIN_KG} and {MAX_KG} kg.</small>
            )}
          </div>

          <fieldset className="field">
            <legend>Service</legend>
            <div className="choice">
              {[
                ['standard', 'Standard', 'Regular network delivery (3–4 days)', null],
                ['express', 'Express', 'Priority handling, 1.5× the price (1–2 days)', '1.5×'],
              ].map(([v, title, desc, badge]) => (
                <label
                  key={v}
                  className={`choice__opt ${v === 'express' ? 'choice__opt--express' : ''} ${serviceType === v ? 'is-on' : ''}`}
                >
                  <input
                    type="radio"
                    name="serviceType"
                    value={v}
                    checked={serviceType === v}
                    onChange={() => setServiceType(v)}
                  />
                  <div className="choice__opt-head">
                    <strong>{title}</strong>
                    {badge && (
                      <span className="tag-express">
                        <ZapIcon size={10} />
                        {badge}
                      </span>
                    )}
                  </div>
                  <small>{desc}</small>
                </label>
              ))}
            </div>
          </fieldset>

          {errors.length > 0 && (
            <ul className="alert alert--error" role="alert">
              {errors.map((m) => <li key={m}>{m}</li>)}
            </ul>
          )}

          <button className="btn btn--primary btn--lg btn--block" disabled={submitting}>
            {submitting ? 'Booking…' : 'Book parcel'}
          </button>
        </form>

        {/* Right: Live Price Summary + Booking Process */}
        <aside className="book__sidebar" aria-label="Price summary and booking steps">
          <div className="summary-card">
            <span className="summary-card__label">Live Price Summary</span>
            <div className="summary-card__route">
              <MapPinIcon size={15} />
              <span>{selectedHub ? `${selectedHub.city} Hub` : 'Origin hub'}</span>
              <ArrowRightIcon size={14} />
              <strong>{destinationCity.trim() || 'Destination city'}</strong>
            </div>

            <div className="summary-card__rows">
              <div className="summary-card__row">
                <span>Base dispatch fee</span>
                <strong className="tabular">{rupees(50)}</strong>
              </div>
              <div className="summary-card__row">
                <span>Weight tariff ({weightValid ? `${w} kg × ₹20` : '₹20 / kg'})</span>
                <strong className="tabular">{weightValid ? rupees(20 * w) : '—'}</strong>
              </div>
              {serviceType === 'express' && (
                <div className="summary-card__row">
                  <span>Express priority (1.5×)</span>
                  <strong className="tabular">{weightValid ? `+${rupees(expressSurcharge)}` : '1.5×'}</strong>
                </div>
              )}
            </div>

            <div className="estimate" aria-live="polite">
              <span>Estimated charge:</span>
              <strong data-testid="estimate">{estimate === null ? '₹___' : rupees(estimate)}</strong>
            </div>

            <p className="estimate__note">
              Formula: ₹50 + ₹20 per kg{serviceType === 'express' ? ', × 1.5 for express' : ''}. Final charge is verified by the server upon booking.
            </p>
          </div>

          <div className="process-card">
            <h3>How SwiftParcel dispatch works</h3>
            <ol className="process-steps">
              <li>
                <span className="process-steps__num">1</span>
                <div>
                  <strong>Select operational hub</strong>
                  <span>Only active hubs accept new bookings; maintenance hubs are automatically paused.</span>
                </div>
              </li>
              <li>
                <span className="process-steps__num">2</span>
                <div>
                  <strong>Receive instant tracking ID</strong>
                  <span>Your unique <span className="mono">SP…</span> code is generated immediately for live tracking.</span>
                </div>
              </li>
              <li>
                <span className="process-steps__num">3</span>
                <div>
                  <strong>Flexible pre-pickup cancel</strong>
                  <span>Cancel anytime from My Parcels before the hub scans your parcel into transit.</span>
                </div>
              </li>
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
