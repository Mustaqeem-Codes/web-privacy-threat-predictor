import { Link } from 'react-router-dom';
import {
  Puzzle,
  Cpu,
  Database,
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  Eye,
  Lock,
  Info,
} from 'lucide-react';
import { BRAND_NAME, CONTACT_EMAIL } from '../constants/site';
import { FEATURE_GLOSS } from '../constants/featureGloss';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import '../styles/HowItWorksPage.css';

const SIGNAL_ITEMS = Object.entries(FEATURE_GLOSS).map(([key, label]) => ({
  key,
  label,
}));

export default function HowItWorksPage() {
  useDocumentTitle('How it works and privacy');

  return (
    <section className="how-page" aria-labelledby="how-page-heading">
      <div className="container how-page__container">
        <header className="how-page__hero">
          <h1 id="how-page-heading" className="how-page__title" tabIndex="-1">
            How {BRAND_NAME} works and protects your privacy
          </h1>
          <p className="how-page__lead">
            {BRAND_NAME} is a student project with a Chrome extension and a web dashboard. It
            looks at how websites behave in your browser and estimates whether a site&apos;s
            tracking looks routine, unusual, or risky.
          </p>
          <div className="how-page__hero-actions">
            <Link to="/dashboard" className="btn btn--primary">
              Go to your scans
            </Link>
            <Link to="/#demo" className="btn btn--secondary">
              Try the live demo
            </Link>
          </div>
        </header>

        <section className="how-page__section" aria-labelledby="flow-heading">
          <h2 id="flow-heading" className="how-page__section-title">
            Three steps behind every scan
          </h2>
          <div className="how-page__steps-grid">
            <article className="how-page__card">
              <div className="how-page__card-icon" aria-hidden="true">
                <Puzzle size={22} />
              </div>
              <h3 className="how-page__card-title">1. Extension checks page activity</h3>
              <p className="how-page__card-text">
                While you browse, the extension counts browser signals such as outside
                requests, cookies, embedded frames, and canvas reads on the site you visit.
              </p>
            </article>

            <article className="how-page__card">
              <div className="how-page__card-icon" aria-hidden="true">
                <Cpu size={22} />
              </div>
              <h3 className="how-page__card-title">2. Model estimates a verdict</h3>
              <p className="how-page__card-text">
                The backend scores those signals and returns a verdict—<strong>Safe</strong>,{' '}
                <strong>Suspicious</strong>, or <strong>Threat</strong>—along with confidence and
                top reasons.
              </p>
            </article>

            <article className="how-page__card">
              <div className="how-page__card-icon" aria-hidden="true">
                <Database size={22} />
              </div>
              <h3 className="how-page__card-title">3. You review results in one place</h3>
              <p className="how-page__card-text">
                Your scan history is saved under your account so you can revisit past sites, read
                plain-English explanations, and share feedback.
              </p>
            </article>
          </div>
        </section>

        <section className="how-page__section" aria-labelledby="verdicts-heading">
          <h2 id="verdicts-heading" className="how-page__section-title">
            What the three verdicts mean
          </h2>
          <div className="how-page__verdicts-grid">
            <article className="how-page__verdict-card how-page__verdict-card--safe">
              <div className="how-page__verdict-head">
                <ShieldCheck size={20} aria-hidden="true" />
                <h3 className="how-page__verdict-name">Safe</h3>
              </div>
              <p className="how-page__card-text">
                Browser activity looks mostly typical for normal web pages, with low signs of
                aggressive cross-site tracking or fingerprinting.
              </p>
            </article>

            <article className="how-page__verdict-card how-page__verdict-card--suspicious">
              <div className="how-page__verdict-head">
                <AlertTriangle size={20} aria-hidden="true" />
                <h3 className="how-page__verdict-name">Suspicious</h3>
              </div>
              <p className="how-page__card-text">
                Some unusual or heavier tracking signals appeared. It does not prove harm on its
                own, but it is worth a closer look.
              </p>
            </article>

            <article className="how-page__verdict-card how-page__verdict-card--threat">
              <div className="how-page__verdict-head">
                <ShieldAlert size={20} aria-hidden="true" />
                <h3 className="how-page__verdict-name">Threat</h3>
              </div>
              <p className="how-page__card-text">
                Signals strongly match patterns linked to heavy third-party tracking or device
                fingerprinting behaviors.
              </p>
            </article>
          </div>
        </section>

        <section className="how-page__section" aria-labelledby="privacy-heading">
          <h2 id="privacy-heading" className="how-page__section-title">
            What we collect and what stays private
          </h2>
          <div className="how-page__privacy-grid">
            <article className="how-page__card">
              <div className="how-page__card-icon" aria-hidden="true">
                <Eye size={22} />
              </div>
              <h3 className="how-page__card-title">What is stored</h3>
              <ul className="how-page__list">
                <li>Your account email address and login session.</li>
                <li>Checked website hostnames (for example, <code>example.com</code>), not full page URLs or passwords.</li>
                <li>Scan verdicts, confidence scores, reasons, explanations, and any feedback you submit.</li>
              </ul>
            </article>

            <article className="how-page__card">
              <div className="how-page__card-icon" aria-hidden="true">
                <Lock size={22} />
              </div>
              <h3 className="how-page__card-title">What we avoid</h3>
              <ul className="how-page__list">
                <li>We do not store your passwords in plain text or in browser logs.</li>
                <li>We focus on hostname-level scan summaries rather than saving full page contents.</li>
                <li>Your saved scan history belongs to your signed-in account.</li>
              </ul>
            </article>
          </div>
        </section>

        <section className="how-page__section" aria-labelledby="signals-heading">
          <h2 id="signals-heading" className="how-page__section-title">
            Signals the model looks at
          </h2>
          <p className="how-page__section-intro">
            Below are the plain-English meanings for the browser signals {BRAND_NAME} tracks.
          </p>
          <div className="how-page__table-wrap">
            <table className="how-page__table">
              <thead>
                <tr>
                  <th scope="col">Plain-English meaning</th>
                  <th scope="col">Signal key</th>
                </tr>
              </thead>
              <tbody>
                {SIGNAL_ITEMS.map((item) => (
                  <tr key={item.key}>
                    <td>{item.label}</td>
                    <td>
                      <code className="how-page__code">{item.key}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="how-page__honesty-box" aria-labelledby="limits-heading">
          <div className="how-page__honesty-head">
            <Info size={20} className="how-page__honesty-icon" aria-hidden="true" />
            <h2 id="limits-heading" className="how-page__honesty-title">
              Project limits to keep in mind
            </h2>
          </div>
          <p className="how-page__card-text">
            {BRAND_NAME} is a student proof of concept. Verdicts and AI explanations are
            statistical estimates—they can miss real risks or flag normal sites by mistake. Do not
            rely on {BRAND_NAME} alone to decide whether a bank, login, or payment page is safe.
          </p>
          <p className="how-page__contact-line">
            Questions about this project? Contact the team at{' '}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </p>
        </aside>
      </div>
    </section>
  );
}
