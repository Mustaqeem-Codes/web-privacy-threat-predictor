import { Link } from 'react-router-dom';
import { Inbox } from 'lucide-react';
import '../styles/EmptyState.css';

export default function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
}) {
  return (
    <div className="empty-state">
      <div className="empty-state__icon-wrap" aria-hidden="true">
        <Icon size={28} />
      </div>

      {title && <h2 className="empty-state__title">{title}</h2>}
      {description && <p className="empty-state__description">{description}</p>}

      {actionLabel && actionTo && (
        <Link to={actionTo} className="btn btn--primary empty-state__action">
          {actionLabel}
        </Link>
      )}

      {actionLabel && !actionTo && typeof onAction === 'function' && (
        <button type="button" onClick={onAction} className="btn btn--primary empty-state__action">
          {actionLabel}
        </button>
      )}
    </div>
  );
}
