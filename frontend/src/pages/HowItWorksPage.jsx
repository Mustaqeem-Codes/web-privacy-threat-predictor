import { useDocumentTitle } from '../utils/useDocumentTitle';
import '../styles/PlaceholderPage.css';

export default function HowItWorksPage() {
  useDocumentTitle('How it works and privacy');

  return (
    <section className="placeholder-page" aria-labelledby="how-it-works-page-heading">
      <div className="container placeholder-page__container">
        <h1 id="how-it-works-page-heading" className="placeholder-page__title" tabIndex="-1">
          How it works and privacy
        </h1>
        <p className="placeholder-page__subtitle">
          Detailed methodology and privacy documentation coming in Step 8.
        </p>
      </div>
    </section>
  );
}
