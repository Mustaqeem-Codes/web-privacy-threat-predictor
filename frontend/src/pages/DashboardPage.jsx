import { useDocumentTitle } from '../utils/useDocumentTitle';
import '../styles/PlaceholderPage.css';

export default function DashboardPage() {
  useDocumentTitle('Your scans');

  return (
    <section className="placeholder-page" aria-labelledby="dashboard-heading">
      <div className="container placeholder-page__container">
        <h1 id="dashboard-heading" className="placeholder-page__title" tabIndex="-1">
          Your scans
        </h1>
        <p className="placeholder-page__subtitle">
          Scan history dashboard coming in Step 6.
        </p>
      </div>
    </section>
  );
}
