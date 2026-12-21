import '../styles/Spinner.css';

export default function Spinner({ label = 'Loading...' }) {
  return (
    <span className="spinner" aria-hidden="true">
      <span className="spinner__ring" aria-hidden="true" />
      <span className="visually-hidden">{label}</span>
    </span>
  );
}
