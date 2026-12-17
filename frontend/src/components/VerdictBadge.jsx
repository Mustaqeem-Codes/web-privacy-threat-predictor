import { ShieldCheck, AlertTriangle, ShieldAlert, HelpCircle } from 'lucide-react';
import { formatPercent } from '../utils/formatPercent';
import '../styles/VerdictBadge.css';

const VERDICT_CONFIG = {
  safe: {
    label: 'Safe',
    description: 'Low privacy risk seen',
    Icon: ShieldCheck,
  },
  suspicious: {
    label: 'Suspicious',
    description: 'Some unusual tracking seen',
    Icon: AlertTriangle,
  },
  threat: {
    label: 'Threat',
    description: 'Strong signs of risky tracking',
    Icon: ShieldAlert,
  },
};

export default function VerdictBadge({ verdict, confidence, size = 'md' }) {
  const normalized = typeof verdict === 'string' ? verdict.toLowerCase().trim() : '';
  const config = VERDICT_CONFIG[normalized] || {
    label: 'Unknown',
    description: 'Verdict not available',
    Icon: HelpCircle,
  };

  const { label, description, Icon } = config;
  const formattedConfidence =
    typeof confidence === 'number' && !Number.isNaN(confidence) ? formatPercent(confidence) : null;

  const badgeText = formattedConfidence ? `${label} (${formattedConfidence})` : label;

  return (
    <span
      className={`verdict-badge verdict-badge--${normalized || 'unknown'} verdict-badge--${size}`}
      aria-label={`${label}. ${description}${formattedConfidence ? `, confidence ${formattedConfidence}` : ''}`}
    >
      <Icon className="verdict-badge__icon" size={size === 'lg' ? 20 : 16} aria-hidden="true" />
      <span className="verdict-badge__label">{badgeText}</span>
    </span>
  );
}
