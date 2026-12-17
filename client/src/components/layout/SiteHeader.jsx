import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import { WhatsAppButton } from '../common/WhatsAppButton';
import { ThemeToggle } from '../common/ThemeToggle';

export function SiteHeader({ settings }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    if (open) {
      document.body.classList.add('mobile-nav-open');
    } else {
      document.body.classList.remove('mobile-nav-open');
    }
    return () => document.body.classList.remove('mobile-nav-open');
  }, [open]);

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/about', label: 'About' },
    { to: '/services', label: 'Services' },
    { to: '/classes', label: 'Course' },
    { to: '/gallery', label: 'Gallery' },
    { to: '/materials', label: 'Materials' },
    { to: '/contact', label: 'Contact' },
  ];

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand" aria-label="Pavi Designer Studio home">
            <span className="brand-mark" style={{ color: '#fbbf24', background: '#72002f' }}>P</span>
            <span>
              <strong>Pavi</strong>
              <em>Designer Studio</em>
            </span>
          </Link>
          <nav className="desktop-nav" aria-label="Primary navigation">
            {navLinks.map(item => (
              <NavLink key={item.to} to={item.to} className={({ isActive }) => (isActive ? 'active' : '')}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="header-actions">
            <ThemeToggle />
            <WhatsAppButton settings={settings} label="WhatsApp" compact />
            <button
              type="button"
              className="menu-button"
              onClick={() => setOpen(v => !v)}
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
            >
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>
      {open && (
        <div className="mobile-menu">
          <div className="container">
            {navLinks.map(([to, label]) => (
              <Link key={to} to={to}>
                {label}
                <ArrowRight size={16} />
              </Link>
            ))}
            <WhatsAppButton settings={settings} label="Start a WhatsApp conversation" />
          </div>
        </div>
      )}
    </>
  );
}

