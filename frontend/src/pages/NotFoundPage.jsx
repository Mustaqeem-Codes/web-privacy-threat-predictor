import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import '../styles/NotFoundPage.css';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');

  return (
    <section className="not-found" aria-labelledby="not-found-heading">
      <div className="container not-found__container">
        <div className="not-found__card">
          <div className="not-found__icon-wrap" aria-hidden="true">
            <Compass size={32} />
          </div>
          <h1 id="not-found-heading" className="not-found__title" tabIndex="-1">
            We couldn&apos;t find that page
          </h1>
          <p className="not-found__text">
            The link may be outdated, or the web address may have a typo.
          </p>
          <div className="not-found__actions">
            <Link to="/" className="btn btn--primary btn--lg">
              Go to home page
            </Link>
            <Link to="/dashboard" className="btn btn--secondary btn--lg">
              Go to your dashboard
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
