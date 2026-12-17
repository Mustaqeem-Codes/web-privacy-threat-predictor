import '../styles/Spinner.css';

export default function Spinner({ label = 'Loading...' }) {
  return (
    <span className="spinner" aria-hidden="false">
      <span className="spinner__ring" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
