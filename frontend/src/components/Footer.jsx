import { Link, useLocation } from 'react-router-dom';
import { BRAND_NAME, NAV_ITEMS } from '../constants/site';
import { scrollToSection } from '../utils/scrollToSection';
import '../styles/Footer.css';

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const location = useLocation();
  const isHomePage = location.pathname === '/';

  const handleSectionClick = (e, hash) => {
    if (isHomePage) {
      e.preventDefault();
      scrollToSection(hash);
    }
  };

  return (
    <footer className="footer">
      <div className="container footer__container">
        <div className="footer__top">
          <div className="footer__brand-col">
            <Link
              to="/"
              className="footer__logo"
              onClick={(e) => handleSectionClick(e, '#top')}
            >
              <img
                src="/logo.svg"
                alt=""
                width="24"
                height="24"
                className="footer__logo-mark"
                aria-hidden="true"
              />
              <span className="footer__brand-name">{BRAND_NAME}</span>
            </Link>
            <p className="footer__tagline">
              A student project: privacy threat prediction in the browser.
            </p>
          </div>

          <nav aria-label="Footer" className="footer__nav">
            <ul className="footer__nav-list">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  {isHomePage ? (
                    <a
                      href={item.href}
                      className="footer__nav-link"
                      onClick={(e) => handleSectionClick(e, item.href)}
                    >
                      {item.label}
                    </a>
                  ) : (
                    <Link to={`/${item.href}`} className="footer__nav-link">
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="footer__bottom">
          <div className="footer__disclaimer">
            <p>Proof of concept. Verdicts are estimates.</p>
            <p>&copy; {currentYear} {BRAND_NAME}.</p>
          </div>
          {isHomePage ? (
            <a
              href="#top"
              className="footer__back-to-top"
              onClick={(e) => handleSectionClick(e, '#top')}
            >
              Back to top
            </a>
          ) : (
            <Link to="/" className="footer__back-to-top">
              Back to home
            </Link>
          )}
        </div>
      </div>
    </footer>
  );
}
