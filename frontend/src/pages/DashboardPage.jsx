import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Search, RefreshCw, ShieldCheck, ArrowUpRight, X } from 'lucide-react';
import { getHistory, API_ERROR_CODES } from '../services/api';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import { formatDate } from '../utils/formatDate';
import { formatPercent } from '../utils/formatPercent';
import VerdictBadge from '../components/VerdictBadge';
import Skeleton from '../components/Skeleton';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import Spinner from '../components/Spinner';
import '../styles/DashboardPage.css';

const FILTER_OPTIONS = [
  { key: 'all', label: 'All' },
  { key: 'safe', label: 'Safe' },
  { key: 'suspicious', label: 'Suspicious' },
  { key: 'threat', label: 'Threat' },
];

function extractScansList(payload) {
  if (!payload || typeof payload !== 'object') return [];
  if (Array.isArray(payload.scans)) return payload.scans;
  if (Array.isArray(payload.items)) return payload.items;
  if (Array.isArray(payload.history)) return payload.history;
  if (Array.isArray(payload.data)) return payload.data;
  return [];
}

function getScanId(scan, index) {
  return scan?.scanId || scan?.id || scan?._id || `scan-${index}`;
}

function getScanHostname(scan) {
  return scan?.hostname || scan?.domain || scan?.host || 'Unknown site';
}

function getScanVerdict(scan) {
  const raw = typeof scan?.verdict === 'string' ? scan.verdict.toLowerCase().trim() : '';
  if (raw === 'safe' || raw === 'suspicious' || raw === 'threat') {
    return raw;
  }
  return 'unknown';
}

function getScanConfidence(scan) {
  if (typeof scan?.confidence === 'number' && !Number.isNaN(scan.confidence)) {
    return scan.confidence;
  }
  const verdict = getScanVerdict(scan);
  const probs = scan?.probabilities;
  if (probs && typeof probs === 'object' && typeof probs[verdict] === 'number') {
    return probs[verdict];
  }
  return null;
}

function getScanTimestamp(scan) {
  return scan?.scannedAt || scan?.createdAt || scan?.updatedAt || scan?.timestamp || '';
}

export default function DashboardPage() {
  useDocumentTitle('Your scans');

  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorAlert, setErrorAlert] = useState(null);
  const [nextBefore, setNextBefore] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const historyLoadLockRef = useRef(false);
  const loadMoreLockRef = useRef(false);

  const loadHistory = useCallback(async () => {
    if (historyLoadLockRef.current) return;
    historyLoadLockRef.current = true;
    setLoading(true);
    setErrorAlert(null);

    try {
      const data = await getHistory({ limit: 50 });
      setScans(extractScansList(data));
      setNextBefore(data?.nextBefore ?? null);
      setLoadMoreError(null);
    } catch (err) {
      const code = err?.code || API_ERROR_CODES.INTERNAL_ERROR;
      if (code === API_ERROR_CODES.NETWORK) {
        setErrorAlert(
          err.message || "Can't reach the server. Check your connection and try again."
        );
      } else {
        setErrorAlert(
          "We couldn't load your saved scans right now. Try refreshing in a moment."
        );
      }
    } finally {
      historyLoadLockRef.current = false;
      setLoading(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (!nextBefore || loadingMore || loadMoreLockRef.current) return;
    loadMoreLockRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(null);

    try {
      const data = await getHistory({ limit: 50, before: nextBefore });
      const newScans = extractScansList(data);
      setScans((current) => {
        const existingIds = new Set(current.map((scan) => scan?.scanId).filter(Boolean));
        return [
          ...current,
          ...newScans.filter((scan) => {
            if (!scan?.scanId || existingIds.has(scan.scanId)) return false;
            existingIds.add(scan.scanId);
            return true;
          }),
        ];
      });
      setNextBefore(data?.nextBefore ?? null);
    } catch (err) {
      const code = err?.code || API_ERROR_CODES.INTERNAL_ERROR;
      setLoadMoreError(
        code === API_ERROR_CODES.NETWORK
          ? err.message || "Can't reach the server. Check your connection and try again."
          : "We couldn't load more scans right now. Try again."
      );
    } finally {
      loadMoreLockRef.current = false;
      setLoadingMore(false);
    }
  }, [loadingMore, nextBefore]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const counts = useMemo(() => {
    const tally = { all: scans.length, safe: 0, suspicious: 0, threat: 0 };
    for (const scan of scans) {
      const v = getScanVerdict(scan);
      if (v === 'safe' || v === 'suspicious' || v === 'threat') {
        tally[v] += 1;
      }
    }
    return tally;
  }, [scans]);

  const filteredScans = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return scans.filter((scan) => {
      const verdict = getScanVerdict(scan);
      if (activeFilter !== 'all' && verdict !== activeFilter) {
        return false;
      }
      if (normalizedSearch) {
        const host = getScanHostname(scan).toLowerCase();
        if (!host.includes(normalizedSearch)) {
          return false;
        }
      }
      return true;
    });
  }, [scans, activeFilter, searchQuery]);

  const hasActiveFilters = activeFilter !== 'all' || searchQuery.trim().length > 0;

  const handleClearFilters = () => {
    setActiveFilter('all');
    setSearchQuery('');
  };

  return (
    <section className="dashboard" aria-labelledby="dashboard-heading">
      <div className="container dashboard__container">
        <div className="dashboard__header">
          <div className="dashboard__title-group">
            <h1 id="dashboard-heading" className="dashboard__title" tabIndex="-1">
              Your scans
            </h1>
            <p className="dashboard__subtitle">
              Hostnames checked by your PrivacyLens extension, with privacy verdicts and dates.
            </p>
          </div>

          <button
            type="button"
            className="btn btn--secondary dashboard__refresh-btn"
            onClick={loadHistory}
            disabled={loading}
          >
            <RefreshCw size={18} className={loading ? 'dashboard__spin' : ''} aria-hidden="true" />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>

        {!loading && !errorAlert && scans.length > 0 && (
          <>
            {nextBefore !== null && (
              <p className="dashboard__summary-note">
                Counts are of the {scans.length} loaded scans.
              </p>
            )}
            <div className="dashboard__summary" aria-label="Scan counts by verdict">
              <div className="dashboard__stat">
                <span className="dashboard__stat-value">{counts.all}</span>
                <span className="dashboard__stat-label">Total scans</span>
              </div>
              <div className="dashboard__stat dashboard__stat--safe">
                <span className="dashboard__stat-value">{counts.safe}</span>
                <span className="dashboard__stat-label">Safe</span>
              </div>
              <div className="dashboard__stat dashboard__stat--suspicious">
                <span className="dashboard__stat-value">{counts.suspicious}</span>
                <span className="dashboard__stat-label">Suspicious</span>
              </div>
              <div className="dashboard__stat dashboard__stat--threat">
                <span className="dashboard__stat-value">{counts.threat}</span>
                <span className="dashboard__stat-label">Threat</span>
              </div>
            </div>
          </>
        )}

        {errorAlert && (
          <div className="dashboard__alert-block">
            <Alert variant="error" title="Could not load scan history">
              <p>{errorAlert}</p>
            </Alert>
            <button
              type="button"
              className="btn btn--primary"
              onClick={loadHistory}
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !errorAlert && scans.length > 0 && (
          <div className="dashboard__controls" role="region" aria-label="Filter and search scans">
            <div className="dashboard__search-wrap">
              <label htmlFor="dashboard-search" className="dashboard__search-label">
                Search website hostname
              </label>
              <div className="dashboard__search-input-box">
                <Search size={18} className="dashboard__search-icon" aria-hidden="true" />
                <input
                  id="dashboard-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="example.com"
                  className="dashboard__search-input"
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="dashboard__clear-search-btn"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery('')}
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className="dashboard__filters" role="group" aria-label="Filter by verdict">
              {FILTER_OPTIONS.map(({ key, label }) => {
                const isSelected = activeFilter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setActiveFilter(key)}
                    className={`dashboard__filter-btn ${
                      isSelected ? 'dashboard__filter-btn--active' : ''
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {loading && (
          <div className="dashboard__loading">
            <Skeleton variant="row" count={4} label="Loading your saved scans..." />
          </div>
        )}

        {!loading && !errorAlert && scans.length === 0 && (
          <EmptyState
            icon={ShieldCheck}
            title="No saved scans yet"
            description="Browse with the PrivacyLens Chrome extension turned on. Checked website hostnames will appear here automatically."
            actionLabel="See how it works"
            actionTo="/how-it-works"
          />
        )}

        {!loading && !errorAlert && scans.length > 0 && filteredScans.length === 0 && (
          <EmptyState
            icon={Search}
            title="No matching scans"
            description="No saved websites match your current search or verdict filter."
            actionLabel={hasActiveFilters ? 'Clear filters' : undefined}
            onAction={hasActiveFilters ? handleClearFilters : undefined}
          />
        )}

        {!loading && !errorAlert && filteredScans.length > 0 && (
          <div className="dashboard__list-wrap">
            <p className="dashboard__result-count" role="status" aria-live="polite">
              Showing {filteredScans.length} of {scans.length} saved{' '}
              {scans.length === 1 ? 'scan' : 'scans'}
            </p>

            <ul className="dashboard__list">
              {filteredScans.map((scan, index) => {
                const id = getScanId(scan, index);
                const hostname = getScanHostname(scan);
                const verdict = getScanVerdict(scan);
                const confidence = getScanConfidence(scan);
                const dateInfo = formatDate(getScanTimestamp(scan));
                const detailPath = `/scan/${encodeURIComponent(id)}`;

                return (
                  <li key={id} className="dashboard__item">
                    <div className="dashboard__item-main">
                      <span className="dashboard__hostname">{hostname}</span>
                      <VerdictBadge verdict={verdict} confidence={confidence} size="sm" />
                    </div>

                    <div className="dashboard__item-meta">
                      {typeof confidence === 'number' && !Number.isNaN(confidence) && (
                        <span className="dashboard__confidence">
                          Confidence: {formatPercent(confidence)}
                        </span>
                      )}

                      <time
                        dateTime={dateInfo.dateTimeAttr || undefined}
                        title={dateInfo.full}
                        className="dashboard__time"
                      >
                        {dateInfo.relative}
                      </time>

                      <Link
                        to={detailPath}
                        className="btn btn--secondary dashboard__detail-link"
                        aria-label={`View scan details for ${hostname}`}
                      >
                        <span>Details</span>
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {nextBefore !== null && !loading && !errorAlert && (
          <div className="dashboard__load-more">
            {loadMoreError && (
              <Alert variant="error" title="Could not load more scans">
                <p>{loadMoreError}</p>
              </Alert>
            )}
            <button
              type="button"
              className="btn btn--secondary"
              onClick={loadMore}
              disabled={loadingMore}
            >
              {loadingMore && <Spinner label="Loading more scans" />}
              <span>{loadingMore ? 'Loading more...' : loadMoreError ? 'Retry loading more' : 'Load more'}</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
