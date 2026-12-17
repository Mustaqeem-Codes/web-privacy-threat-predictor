import { useDocumentTitle } from '../utils/useDocumentTitle';
import '../styles/PlaceholderPage.css';

export default function ScanDetailPage() {
  useDocumentTitle('Scan details');

  return (
    <section className="placeholder-page" aria-labelledby="scan-detail-heading">
      <div className="container placeholder-page__container">
        <h1 id="scan-detail-heading" className="placeholder-page__title" tabIndex="-1">
          Scan details
        </h1>
        <p className="placeholder-page__subtitle">
          Detailed scan breakdown coming in Step 7.
        </p>
      </div>
    </section>
  );
}
