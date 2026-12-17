import { useEffect } from 'react';
import { BRAND_NAME } from '../constants/site';

/**
 * Sets document.title consistently across pages.
 * @param {string} title - Page-specific title (e.g., "Your scans").
 */
export function useDocumentTitle(title) {
  useEffect(() => {
    if (!title) {
      document.title = `${BRAND_NAME} | Browser Privacy & Threat Analysis`;
      return;
    }

    if (title.includes(BRAND_NAME)) {
      document.title = title;
      return;
    }

    document.title = `${title} | ${BRAND_NAME}`;
  }, [title]);
}
