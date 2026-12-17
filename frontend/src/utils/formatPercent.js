/**
 * Formats a probability (0 to 1) into a plain-English percentage string.
 * Never outputs "0%" or "100%".
 * @param {number} probability
 * @returns {string}
 */
export function formatPercent(probability) {
  if (typeof probability !== 'number' || Number.isNaN(probability)) {
    return '—';
  }

  if (probability < 0.01) {
    return 'under 1%';
  }

  if (probability > 0.99) {
    return 'over 99%';
  }

  return `${Math.round(probability * 100)}%`;
}

/**
 * Returns a clamped integer between 1 and 99 for visual bars and meters.
 * @param {number} probability
 * @returns {number}
 */
export function toPercentValue(probability) {
  if (typeof probability !== 'number' || Number.isNaN(probability)) {
    return 0;
  }
  if (probability < 0.01) return 1;
  if (probability > 0.99) return 99;
  return Math.round(probability * 100);
}
