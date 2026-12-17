import { describeReason } from '../constants/featureGloss';
import '../styles/ReasonList.css';

export default function ReasonList({ reasons = [], emptyText = 'No specific reasons were recorded for this scan.' }) {
  const items = Array.isArray(reasons) ? reasons.filter((item) => item && item.feature) : [];

  if (items.length === 0) {
    return <p className="reason-list__empty">{emptyText}</p>;
  }

  return (
    <ul className="reason-list">
      {items.map((reason, index) => {
        const text = describeReason(reason);
        return (
          <li key={`${reason.feature}-${index}`} className="reason-list__item">
            <span className="reason-list__text">{text}</span>
          </li>
        );
      })}
    </ul>
  );
}
