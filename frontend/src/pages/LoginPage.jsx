import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ProgressTrack from '../components/ProgressTrack.jsx';
import { ServiceBadge, StatusBadge } from '../components/StatusBadge.jsx';
import { formatDateTime, getEstimatedDelivery } from '../utils/parcelMeta.js';
import { AlertCircleIcon, ArrowRightIcon, SearchIcon } from '../components/Icons.jsx';
import logisticsDiorama from '../assets/logistics-diorama.jpg';

function HeroRibbonBackdrop() {
  return (
    <svg className="hero-card__ribbon" viewBox="0 0 600 420" preserveAspectRatio="none" fill="none" aria-hidden="true">
      <path
        d="M-30 95 C 120 20, 260 190, 430 80 C 510 28, 575 65, 630 35"
        stroke="#B9D9A8"
        strokeWidth="22"
        strokeLinecap="round"
        opacity="0.22"
      />
      <path
        d="M-20 355 C 150 265, 320 405, 510 280 C 565 245, 600 265, 640 245"
        stroke="#E9A16B"
        strokeWidth="12"
        strokeLinecap="round"
        opacity="0.24"
      />
    </svg>
  );
}

function TrackWidget() {
  const [id, setId] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onTrack = async (e) => {
    e.preventDefault();
    if (!id.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await api(`/parcels/track/${encodeURIComponent(id.trim())}`);
      setResult(res.data);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? 'No parcel found with that tracking ID. Check the ID and try again.'
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="track-widget" aria-labelledby="track-h">
      <div className="track-widget__head">
        <div>
          <h2 id="track-h">Quick parcel lookup</h2>
          <p className="muted">Paste a tracking ID to check live transit status. No account needed.</p>
        </div>
        <Link to="/track" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
          Full tracker →
        </Link>
      </div>

      <form className="track-form" onSubmit={onTrack}>
        <label htmlFor="trk" className="sr-only">Tracking ID</label>
        <div className="input-icon-wrap" style={{ flex: 1 }}>
          <span className="input-icon-wrap__icon"><SearchIcon size={16} /></span>
          <input
            id="trk"
            className="input input--mono"
            placeholder="SP1796717340652..."
            value={id}
            onChange={(e) => setId(e.target.value)}
            autoComplete="off"
          />
        </div>
        <button className="btn btn--primary" disabled={loading}>
          {loading ? 'Looking…' : 'Track'}
        </button>
      </form>

      {error && (
        <div className="alert alert--error" role="alert" style={{ marginTop: '1rem', marginBottom: 0 }}>
          <div className="alert__body">
            <span className="alert__icon"><AlertCircleIcon size={17} /></span>
            <span>{error}</span>
          </div>
        </div>
      )}

      {result && (
        <div className="track-result" role="status">
          <div className="track-result__top">
            <div>
              <span className="mono" style={{ fontWeight: 600 }}>{result.trackingId}</span>
              <span className="muted"> to </span>
              <strong>{result.destinationCity}</strong>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <ServiceBadge serviceType={result.serviceType} />
              <StatusBadge status={result.status} />
            </div>
          </div>
          <ProgressTrack status={result.status} />
          <div className="track-result__foot">
            <span className="muted" style={{ fontSize: '0.82rem' }}>
              {getEstimatedDelivery(result)} · Updated {formatDateTime(result.updatedAt)}
            </span>
            <Link
              to={`/track/${encodeURIComponent(result.trackingId)}`}
              style={{ fontSize: '0.84rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
            >
              View timeline <ArrowRightIcon size={14} />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

export default function LoginPage() {
  const { token, role, login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState([]);
  const [loading, setLoading] = useState(false);

  if (token) return <Navigate to={role === 'agent' ? '/agent' : '/book'} replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const fillDemo = (email, password) => {
    setMode('login');
    setError([]);
    setForm((f) => ({ ...f, email, password }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setError([]);
    setLoading(true);
    try {
      if (mode === 'register') {
        await api('/auth/register', {
          method: 'POST',
          body: {
            name: form.name,
            email: form.email,
            phone: form.phone || undefined,
            password: form.password,
          },
        });
      }
      const res = await api('/auth/login', {
        method: 'POST',
        body: { email: form.email, password: form.password },
      });
      login(res.data.token, res.data.customer);
      notify(`Signed in as ${res.data.customer.name}`);
      const from = location.state?.from;
      const customerPages = ['/book', '/my-parcels'];
      const dest = res.data.customer.role === 'agent' ? '/agent' : customerPages.includes(from) ? from : '/book';
      navigate(dest, { replace: true });
    } catch (err) {
      setError(err.details?.length ? err.details : [err.message]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login">
      <div className="login-showcase">
        <section className="hero-card" aria-labelledby="hero-h">
          <HeroRibbonBackdrop />
          <div className="hero-card__top">
            <span className="hero-card__badge">
              <span className="eyebrow__dot" />
              Regional Hub Courier Network
            </span>
            <h1 id="hero-h">Where is my parcel?</h1>
            <p className="hero-card__lede">
              Book regional dispatches across operational hubs, get transparent weight-based pricing, and follow every scan from pickup to doorstep.
            </p>
          </div>

          <div className="hero-diorama">
            <img
              src={logisticsDiorama}
              alt="Isometric 3D miniature logistics diorama featuring a sorting hub, connected roads, parcels, and delivery vans"
            />
            <div className="hero-diorama__glow" aria-hidden="true" />
          </div>

          <div className="hero-stats">
            <div className="hero-stat">
              <strong>4 Hubs</strong>
              <span>Regional sorting network</span>
            </div>
            <div className="hero-stat">
              <strong>₹50 Base</strong>
              <span>+ ₹20/kg transparent tariff</span>
            </div>
            <div className="hero-stat">
              <strong>1.5× Express</strong>
              <span>Priority dispatch lane</span>
            </div>
          </div>
        </section>

        <TrackWidget />
      </div>

      <section className="auth" aria-labelledby="auth-h">
        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'is-active' : ''}
            onClick={() => { setMode('login'); setError([]); }}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={mode === 'register' ? 'is-active' : ''}
            onClick={() => { setMode('register'); setError([]); }}
          >
            Create account
          </button>
        </div>

        <h2 id="auth-h">{mode === 'login' ? 'Welcome back' : 'Book your first parcel'}</h2>
        <p className="auth__sub">
          {mode === 'login'
            ? 'Sign in to manage bookings, view live status, or operate hub queues.'
            : 'Create a customer account in seconds to start shipping with SwiftParcel.'}
        </p>

        <form onSubmit={submit} noValidate>
          {mode === 'register' && (
            <>
              <label className="field">
                <span>Full name</span>
                <input
                  className="input"
                  placeholder="e.g. Aarav Patel"
                  value={form.name}
                  onChange={set('name')}
                  autoComplete="name"
                  required
                />
              </label>
              <label className="field">
                <span>Phone <em>(optional)</em></span>
                <input
                  className="input"
                  inputMode="tel"
                  placeholder="e.g. 9876543210"
                  value={form.phone}
                  onChange={set('phone')}
                  autoComplete="tel"
                />
              </label>
            </>
          )}
          <label className="field">
            <span>Email</span>
            <input
              className="input"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={set('email')}
              autoComplete="email"
              required
            />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              className="input"
              type="password"
              placeholder="Minimum 6 characters"
              value={form.password}
              onChange={set('password')}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={6}
              required
            />
          </label>

          {error.length > 0 && (
            <ul className="alert alert--error" role="alert">
              {error.map((m) => <li key={m}>{m}</li>)}
            </ul>
          )}

          <button className="btn btn--primary btn--lg btn--block" disabled={loading}>
            {loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <div className="demo-strip">
          <span>Demo quick-fill:</span>
          <div className="demo-strip__btns">
            <button
              type="button"
              className="chip-btn"
              onClick={() => fillDemo('customer@swiftparcel.test', 'Customer@123')}
            >
              Customer
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => fillDemo('agent@swiftparcel.test', 'Agent@123')}
            >
              Agent
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
