import { useDocumentTitle } from '../utils/useDocumentTitle';
import '../styles/PlaceholderPage.css';

export default function LoginPage() {
  useDocumentTitle('Log in');

  return (
    <section className="placeholder-page" aria-labelledby="login-heading">
      <div className="container placeholder-page__container">
        <h1 id="login-heading" className="placeholder-page__title" tabIndex="-1">
          Log in
        </h1>
        <p className="placeholder-page__subtitle">
          Log in form coming in Step 4.
        </p>
      </div>
    </section>
  );
}
