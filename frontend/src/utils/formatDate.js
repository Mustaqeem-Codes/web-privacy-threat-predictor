const FULL_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

/**
 * Formats an ISO timestamp into both a plain-English relative string
 * and a full accessible date-time string.
 * @param {string} isoString
 * @returns {{ relative: string, full: string, dateTimeAttr: string }}
 */
export function formatDate(isoString) {
  if (!isoString) {
    return { relative: 'Unknown date', full: 'Unknown date', dateTimeAttr: '' };
  }

  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return { relative: 'Unknown date', full: 'Unknown date', dateTimeAttr: '' };
  }

  const full = FULL_DATE_FORMATTER.format(date);
  const dateTimeAttr = date.toISOString();
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (diffSeconds < 45) {
    return { relative: 'Just now', full, dateTimeAttr };
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return {
      relative: diffMinutes === 1 ? '1 minute ago' : `${diffMinutes} minutes ago`,
      full,
      dateTimeAttr,
    };
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return {
      relative: diffHours === 1 ? '1 hour ago' : `${diffHours} hours ago`,
      full,
      dateTimeAttr,
    };
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return {
      relative: diffDays === 1 ? '1 day ago' : `${diffDays} days ago`,
      full,
      dateTimeAttr,
    };
  }

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffDays < 30) {
    return {
      relative: diffWeeks === 1 ? '1 week ago' : `${diffWeeks} weeks ago`,
      full,
      dateTimeAttr,
    };
  }

  return {
    relative: SHORT_DATE_FORMATTER.format(date),
    full,
    dateTimeAttr,
  };
}
