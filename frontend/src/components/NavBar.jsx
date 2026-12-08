import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { MenuIcon, XIcon } from './Icons.jsx';

export default function NavBar() {
  const { token, role, customer, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate('/');
  };

  const initials = (customer?.name || 'SP')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <header className="nav">
      <div className="nav__inner">
        <Link to="/" className="brand" aria-label="SwiftParcel home" onClick={() => setMenuOpen(false)}>
          <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="var(--brand)" />
            <path d="M7 12l9-5 9 5v9l-9 5-9-5z" fill="none" stroke="#F6F4EF" strokeWidth="2" strokeLinejoin="round" />
            <path d="M7 12l9 5 9-5M16 17v9" fill="none" stroke="var(--signal)" strokeWidth="2" />
          </svg>
          <span>SwiftParcel</span>
          <span className="brand__tag">Logistics</span>
        </Link>

        <nav className={`nav__links ${menuOpen ? 'is-open' : ''}`} aria-label="Main">
          {token && role === 'customer' && (
            <>
              <NavLink to="/book" onClick={() => setMenuOpen(false)}>Book a parcel</NavLink>
              <NavLink to="/my-parcels" onClick={() => setMenuOpen(false)}>My parcels</NavLink>
            </>
          )}
          {token && role === 'agent' && (
            <NavLink to="/agent" onClick={() => setMenuOpen(false)}>Agent panel</NavLink>
          )}
          {!token && (
            <NavLink to="/" end onClick={() => setMenuOpen(false)}>Sign in</NavLink>
          )}
          <NavLink to="/track" onClick={() => setMenuOpen(false)}>Track parcel</NavLink>
        </nav>

        {token && (
          <div className="nav__user">
            <div className="nav__identity" title={customer?.email}>
              <span className="nav__avatar" aria-hidden="true">{initials}</span>
              <span className="nav__who">{customer?.name}</span>
              <span className="nav__role">{role}</span>
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={handleLogout}>
              Log out
            </button>
          </div>
        )}

        <button
          type="button"
          className="nav__toggle"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMenuOpen((o) => !o)}
        >
          {menuOpen ? <XIcon size={19} /> : <MenuIcon size={19} />}
        </button>
      </div>
    </header>
  );
}
