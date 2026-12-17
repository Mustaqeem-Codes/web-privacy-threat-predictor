import { useDocumentTitle } from '../utils/useDocumentTitle';
import '../styles/PlaceholderPage.css';

export default function RegisterPage() {
  useDocumentTitle('Create an account');

  return (
    <section className="placeholder-page" aria-labelledby="register-heading">
      <div className="container placeholder-page__container">
        <h1 id="register-heading" className="placeholder-page__title" tabIndex="-1">
          Create an account
        </h1>
        <p className="placeholder-page__subtitle">
          Registration form coming in Step 3.
        </p>
      </div>
    </section>
  );
}
