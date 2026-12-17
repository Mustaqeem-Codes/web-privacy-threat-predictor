import { formatPercent, toPercentValue } from '../utils/formatPercent';
import '../styles/ProbabilityBars.css';

const ROWS = [
  { key: 'safe', label: 'Safe' },
  { key: 'suspicious', label: 'Suspicious' },
  { key: 'threat', label: 'Threat' },
];

export default function ProbabilityBars({ probabilities }) {
  const safeProb = probabilities && typeof probabilities === 'object' ? probabilities : {};

  return (
    <div className="prob-bars" role="group" aria-label="Score breakdown by verdict">
      {ROWS.map(({ key, label }) => {
        const rawValue = safeProb[key];
        const percentText = formatPercent(rawValue);
        const barWidth = toPercentValue(rawValue);

        return (
          <div key={key} className="prob-bars__row">
            <div className="prob-bars__meta">
              <span className="prob-bars__label">{label}</span>
              <span className="prob-bars__value">{percentText}</span>
            </div>
            <div
              className="prob-bars__track"
              role="meter"
              aria-label={`${label} score`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={barWidth}
              aria-valuetext={percentText}
            >
              <div
                className={`prob-bars__fill prob-bars__fill--${key}`}
                style={{ width: `${barWidth}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
