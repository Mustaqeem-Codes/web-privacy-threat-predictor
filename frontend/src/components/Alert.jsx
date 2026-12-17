import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import '../styles/Alert.css';

const VARIANT_CONFIG = {
  error: {
    role: 'alert',
    Icon: AlertCircle,
  },
  success: {
    role: 'status',
    Icon: CheckCircle2,
  },
  info: {
    role: 'status',
    Icon: Info,
  },
};

export default function Alert({ variant = 'info', title, children, alertRef, className = '' }) {
  const safeVariant = Object.prototype.hasOwnProperty.call(VARIANT_CONFIG, variant) ? variant : 'info';
  const { role, Icon } = VARIANT_CONFIG[safeVariant];

  return (
    <div
      ref={alertRef}
      role={role}
      tabIndex={alertRef ? -1 : undefined}
      className={`alert alert--${safeVariant} ${className}`.trim()}
    >
      <Icon size={20} className="alert__icon" aria-hidden="true" />
      <div className="alert__body">
        {title && <p className="alert__title">{title}</p>}
        {children && <div className="alert__content">{children}</div>}
      </div>
    </div>
  );
}
