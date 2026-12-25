import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bookmark, Grid2X2, HelpCircle, Home, MapPin, Menu, Phone, Sparkles, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { hasSeenWelcomeGuide, WelcomeGuide } from './WelcomeGuide';

interface LayoutProps {
  children: ReactNode;
}

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/gallery', label: 'Tile Gallery', icon: Grid2X2, end: false },
  { to: '/saved', label: 'My Designs', icon: Bookmark, end: false },
];

const MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=Singla+Marble+House+Near+Railway+Road+Barara';

export function Layout({ children }: LayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // First-time visual walkthrough opens automatically once for new visitors (never on /smh-admin)
  useEffect(() => {
    if (location.pathname === '/smh-admin') return;
    if (!hasSeenWelcomeGuide()) {
      const timer = setTimeout(() => setGuideOpen(true), 450);
      return () => clearTimeout(timer);
    }
  }, [location.pathname]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" aria-label="SINGLA MARBLE HOUSE Home">
            <BrandLogo variant="horizontal" />
          </Link>

          <nav className="nav-desktop" aria-label="Primary">
            {NAV_ITEMS.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                {label}
              </NavLink>
            ))}
            <button
              type="button"
              className="nav-link"
              style={{ border: 0, background: 'transparent' }}
              onClick={() => setGuideOpen(true)}
              title="How to use this app"
              aria-label="Open quick help guide"
            >
              <HelpCircle size={17} /> Guide
            </button>
            <Link to="/visualize" className="btn btn-cta-nav btn-sm" style={{ marginLeft: 6 }}>
              <Sparkles size={14} /> Visualizer
            </Link>
          </nav>

          <button
            type="button"
            className="menu-toggle"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {menuOpen && (
        <div
          className="mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          onClick={() => setMenuOpen(false)}
        >
          <div className="mobile-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '4px 10px 14px', borderBottom: '1px solid var(--border-subtle)' }}>
              <BrandLogo variant="horizontal" />
            </div>
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `mobile-drawer-link${isActive ? ' active' : ''}`
                }
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ))}
            <button
              type="button"
              className="mobile-drawer-link"
              style={{ border: 0, background: 'transparent', textAlign: 'left' }}
              onClick={() => {
                setMenuOpen(false);
                setGuideOpen(true);
              }}
            >
              <HelpCircle size={18} /> How to Use
            </button>
            <Link to="/visualize" className="btn btn-cta-highlight btn-full" style={{ marginTop: 10 }}>
              <Sparkles size={16} /> Visualizer
            </Link>
          </div>
        </div>
      )}

      <main style={{ flex: 1 }}>{children}</main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10 }}>
            <BrandLogo variant="stacked" showTagline inverted />
            <span style={{ fontSize: '0.78rem', color: 'rgba(250, 247, 241, 0.72)' }}>
              &copy; {new Date().getFullYear()} Singla Marble House. All rights reserved.
            </span>
          </div>

          <div className="footer-contact">
            <strong style={{ color: '#e8bd4c', fontWeight: 600, fontSize: '0.96rem', letterSpacing: '0.04em' }}>
              Visit &amp; Contact
            </strong>
            <a href="tel:+919416156375" className="footer-link-dark">
              <Phone size={15} color="#e8bd4c" />
              <span>9416156375 (Vikas Singla)</span>
            </a>
            <div className="footer-link-dark" style={{ cursor: 'default' }}>
              <MapPin size={15} color="#e8bd4c" style={{ flexShrink: 0 }} />
              <span>Near Railway Road, Barara</span>
            </div>
            <a
              href={MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-gold btn-sm"
              style={{ marginTop: 4 }}
            >
              <MapPin size={14} /> Open Location in Google Maps
            </a>
          </div>
        </div>
      </footer>

      <WelcomeGuide
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onStartVisualizer={() => {
          setGuideOpen(false);
          navigate('/visualize');
        }}
      />
    </div>
  );
}
