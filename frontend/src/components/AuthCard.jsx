import '../styles/AuthCard.css';

export default function AuthCard({ title, subtitle, children, footer, headingId = 'auth-heading' }) {
  return (
    <section className="auth-page" aria-labelledby={headingId}>
      <div className="container auth-page__container">
        <div className="auth-card">
          <div className="auth-card__header">
            <h1 id={headingId} className="auth-card__title" tabIndex="-1">
              {title}
            </h1>
            {subtitle && <p className="auth-card__subtitle">{subtitle}</p>}
          </div>

          <div className="auth-card__body">{children}</div>

          {footer && <div className="auth-card__footer">{footer}</div>}
        </div>
      </div>
    </section>
  );
}
