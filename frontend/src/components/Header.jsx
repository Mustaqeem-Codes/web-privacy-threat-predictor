import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, ChevronDown, LogOut, User } from 'lucide-react';
import { BRAND_NAME, NAV_ITEMS } from '../constants/site';
import { scrollToSection } from '../utils/scrollToSection';
import { useAuth } from '../context/AuthContext';
import AccessibilityToolbar from './AccessibilityToolbar';
import '../styles/Header.css';

export default function Header() {
  const { user, status, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);

  const mobileToggleRef = useRef(null);
  const accountWrapperRef = useRef(null);
  const accountButtonRef = useRef(null);
  const accountMenuRef = useRef(null);

  const isAuthed = status === 'authed' && Boolean(user);
  const isHomePage = location.pathname === '/';

  const closeAllMenus = () => {
    setIsMobileMenuOpen(false);
    setIsAccountMenuOpen(false);
  };

  const handleLogoClick = (e) => {
    closeAllMenus();
    if (isHomePage) {
      e.preventDefault();
      scrollToSection('#top');
    }
  };

  const handleSectionLinkClick = (e, hash) => {
    closeAllMenus();
    if (isHomePage) {
      e.preventDefault();
      scrollToSection(hash);
    }
  };

  const handleLogout = () => {
    closeAllMenus();
    logout();
    navigate('/', { replace: true });
  };

  // Close menus on route change
  useEffect(() => {
    closeAllMenus();
  }, [location.pathname]);

  // Focus first item when account menu opens
  useEffect(() => {
    if (isAccountMenuOpen && accountMenuRef.current) {
      const firstItem = accountMenuRef.current.querySelector('[role="menuitem"]');
      firstItem?.focus();
    }
  }, [isAccountMenuOpen]);

  // Handle Escape key and outside clicks
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isAccountMenuOpen) {
          setIsAccountMenuOpen(false);
          accountButtonRef.current?.focus();
        }
        if (isMobileMenuOpen) {
          setIsMobileMenuOpen(false);
          mobileToggleRef.current?.focus();
        }
      }
    };

    const handlePointerDown = (e) => {
      if (
        isAccountMenuOpen &&
        accountWrapperRef.current &&
        !accountWrapperRef.current.contains(e.target)
      ) {
        setIsAccountMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isAccountMenuOpen, isMobileMenuOpen]);

  // Close mobile drawer when resizing to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024 && isMobileMenuOpen) {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isMobileMenuOpen]);

  const handleAccountButtonKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      if (!isAccountMenuOpen) {
        e.preventDefault();
        setIsAccountMenuOpen(true);
      }
    }
  };

  const handleAccountMenuKeyDown = (e) => {
    if (!accountMenuRef.current) return;
    const items = Array.from(accountMenuRef.current.querySelectorAll('[role="menuitem"]'));
    if (items.length === 0) return;

    const currentIndex = items.indexOf(document.activeElement);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIndex = (currentIndex + 1) % items.length;
      items[nextIndex].focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIndex = (currentIndex - 1 + items.length) % items.length;
      items[prevIndex].focus();
    } else if (e.key === 'Tab') {
      setIsAccountMenuOpen(false);
    }
  };

  return (
    <header className="header">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="container header__container">
        <Link to="/" className="header__logo" onClick={handleLogoClick}>
          <img
            src="/logo.svg"
            alt=""
            width="28"
            height="28"
            className="header__logo-mark"
            aria-hidden="true"
          />
          <span className="header__brand">{BRAND_NAME}</span>
        </Link>

        {/* Desktop Navigation */}
        <nav aria-label="Main" className="header__nav">
          {isAuthed ? (
            <ul className="header__nav-list">
              <li>
                <NavLink
                  to="/dashboard"
                  className={({ isActive }) =>
                    `header__nav-link ${isActive ? 'header__nav-link--active' : ''}`
                  }
                >
                  Dashboard
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/how-it-works"
                  className={({ isActive }) =>
                    `header__nav-link ${isActive ? 'header__nav-link--active' : ''}`
                  }
                >
                  How it works
                </NavLink>
              </li>
            </ul>
          ) : (
            <ul className="header__nav-list">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  {isHomePage ? (
                    <a
                      href={item.href}
                      className="header__nav-link"
                      onClick={(e) => handleSectionLinkClick(e, item.href)}
                    >
                      {item.label}
                    </a>
                  ) : (
                    <Link
                      to={`/${item.href}`}
                      className="header__nav-link"
                      onClick={closeAllMenus}
                    >
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </nav>

        <div className="header__actions">
          <div className="header__slots">
            <div id="a11y-toolbar-slot">
              <AccessibilityToolbar />
            </div>
            <div id="theme-toggle-slot" aria-label="Theme toggle placeholder"></div>
          </div>

          {isAuthed ? (
            <div className="header__account" ref={accountWrapperRef}>
              <button
                ref={accountButtonRef}
                type="button"
                className="btn btn--secondary header__account-btn"
                aria-haspopup="menu"
                aria-expanded={isAccountMenuOpen}
                aria-controls="account-menu"
                onClick={() => setIsAccountMenuOpen((prev) => !prev)}
                onKeyDown={handleAccountButtonKeyDown}
              >
                <User size={18} aria-hidden="true" />
                <span className="header__account-email">{user.email}</span>
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className={`header__account-chevron ${isAccountMenuOpen ? 'is-open' : ''}`}
                />
              </button>

              {isAccountMenuOpen && (
                <div
                  id="account-menu"
                  ref={accountMenuRef}
                  role="menu"
                  aria-label="Account options"
                  className="header__account-menu"
                  onKeyDown={handleAccountMenuKeyDown}
                >
                  <button
                    type="button"
                    role="menuitem"
                    className="header__account-menu-item"
                    onClick={handleLogout}
                  >
                    <LogOut size={18} aria-hidden="true" />
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="header__auth-desktop">
              <Link to="/login" className="btn btn--secondary header__auth-btn">
                Log in
              </Link>
              <Link to="/register" className="btn btn--primary header__auth-btn">
                Get started
              </Link>
            </div>
          )}

          <button
            ref={mobileToggleRef}
            type="button"
            className="header__menu-toggle"
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-menu"
            aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
          >
            {isMobileMenuOpen ? (
              <X size={24} aria-hidden="true" />
            ) : (
              <Menu size={24} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      <div
        id="mobile-menu"
        className={`header__mobile-menu ${isMobileMenuOpen ? 'is-open' : ''}`}
      >
        <nav aria-label="Mobile Main" className="header__mobile-nav">
          {isAuthed ? (
            <ul className="header__mobile-nav-list">
              <li>
                <NavLink
                  to="/dashboard"
                  className={({ isActive }) =>
                    `header__mobile-nav-link ${isActive ? 'header__mobile-nav-link--active' : ''}`
                  }
                  onClick={closeAllMenus}
                >
                  Dashboard
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/how-it-works"
                  className={({ isActive }) =>
                    `header__mobile-nav-link ${isActive ? 'header__mobile-nav-link--active' : ''}`
                  }
                  onClick={closeAllMenus}
                >
                  How it works
                </NavLink>
              </li>
            </ul>
          ) : (
            <ul className="header__mobile-nav-list">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  {isHomePage ? (
                    <a
                      href={item.href}
                      className="header__mobile-nav-link"
                      onClick={(e) => handleSectionLinkClick(e, item.href)}
                    >
                      {item.label}
                    </a>
                  ) : (
                    <Link
                      to={`/${item.href}`}
                      className="header__mobile-nav-link"
                      onClick={closeAllMenus}
                    >
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </nav>

        <div className="header__mobile-footer">
          {isAuthed ? (
            <div className="header__mobile-account">
              <p className="header__mobile-email">{user.email}</p>
              <button
                type="button"
                className="btn btn--secondary btn--lg header__mobile-full-btn"
                onClick={handleLogout}
              >
                <LogOut size={20} aria-hidden="true" />
                <span>Log out</span>
              </button>
            </div>
          ) : (
            <div className="header__mobile-auth-actions">
              <Link
                to="/login"
                className="btn btn--secondary btn--lg header__mobile-full-btn"
                onClick={closeAllMenus}
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="btn btn--primary btn--lg header__mobile-full-btn"
                onClick={closeAllMenus}
              >
                Get started
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
