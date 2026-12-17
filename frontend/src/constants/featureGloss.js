export const FEATURE_GLOSS = {
  net_unique_third: 'different outside websites contacted',
  net_req_third: 'requests sent to outside websites',
  net_script_req_third: 'scripts loaded from outside websites',
  net_post_third: 'data submissions sent to outside websites',
  net_post_bytes_third: 'amount of data sent to outside websites',
  cookie_reads: 'times the page read cookies',
  cookie_writes: 'times the page saved cookies',
  fetch_calls: 'background data requests (fetch)',
  xhr_calls: 'background data requests (XHR)',
  page_n_links: 'links on the page',
  page_n_iframes: 'embedded frames on the page',
  canvas_getImageData: 'times the page read pixels from a hidden drawing area (can be used to recognize your device)',
  canvas_toDataURL: 'times the page exported a hidden drawing (can be used to recognize your device)',
};

/**
 * Returns the plain-English label for a feature key, falling back
 * to replacing underscores with spaces for unknown keys.
 * @param {string} featureName
 * @returns {string}
 */
export function getFeatureLabel(featureName) {
  if (!featureName) return '';
  if (Object.prototype.hasOwnProperty.call(FEATURE_GLOSS, featureName)) {
    return FEATURE_GLOSS[featureName];
  }
  return String(featureName).replace(/_/g, ' ');
}

/**
 * Formats a reason object ({ feature, value }) into a plain-English sentence.
 * @param {{ feature: string, value: number }} reason
 * @returns {string}
 */
export function describeReason(reason) {
  if (!reason || !reason.feature) return '';

  const label = getFeatureLabel(reason.feature);
  const value = Number(reason.value);

  if (Number.isNaN(value) || value === 0) {
    if (label.startsWith('times ') || label.startsWith('amount ')) {
      return `Not seen: ${label}`;
    }
    return `No ${label}`;
  }

  if (reason.feature === 'net_post_bytes_third') {
    return `${value.toLocaleString()} bytes (${label})`;
  }

  if (value === 1 && label.startsWith('times the page ')) {
    return `1 time the page ${label.slice('times the page '.length)}`;
  }

  return `${value.toLocaleString()} ${label}`;
}
