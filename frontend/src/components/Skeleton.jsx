import '../styles/Skeleton.css';

export default function Skeleton({
  variant = 'line',
  count = 1,
  label = 'Loading content...',
}) {
  const total = Math.max(1, Number(count) || 1);

  return (
    <div className="skeleton-group" role="status" aria-live="polite" aria-label={label}>
      {Array.from({ length: total }).map((_, idx) => {
        if (variant === 'card') {
          return (
            <div key={idx} className="skeleton-card" aria-hidden="true">
              <div className="skeleton__block skeleton__block--title" />
              <div className="skeleton__block skeleton__block--line" />
              <div className="skeleton__block skeleton__block--short" />
            </div>
          );
        }

        if (variant === 'row') {
          return (
            <div key={idx} className="skeleton-row" aria-hidden="true">
              <div className="skeleton__block skeleton__block--cell-lg" />
              <div className="skeleton__block skeleton__block--cell-sm" />
              <div className="skeleton__block skeleton__block--cell-md" />
            </div>
          );
        }

        return (
          <div
            key={idx}
            className={`skeleton__block ${
              idx === total - 1 && total > 1 ? 'skeleton__block--short' : 'skeleton__block--line'
            }`}
            aria-hidden="true"
          />
        );
      })}
      <span className="sr-only">{label}</span>
    </div>
  );
}
