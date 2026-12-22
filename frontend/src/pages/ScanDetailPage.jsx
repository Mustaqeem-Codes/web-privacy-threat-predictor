import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Sparkles, ThumbsUp, ThumbsDown, Check } from 'lucide-react';
import { getScan, explainScan, sendFeedback, API_ERROR_CODES } from '../services/api';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import { formatDate } from '../utils/formatDate';
import { formatPercent } from '../utils/formatPercent';
import VerdictBadge from '../components/VerdictBadge';
import ProbabilityBars from '../components/ProbabilityBars';
import ReasonList from '../components/ReasonList';
import Skeleton from '../components/Skeleton';
import Alert from '../components/Alert';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import '../styles/ScanDetailPage.css';

function unwrapScanData(payload) {
  if (!payload || typeof payload !== 'object') return null;
  if (payload.scan && typeof payload.scan === 'object') return payload.scan;
  if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
    return payload.data;
  }
  return payload;
}

function getHostname(scan) {
  return scan?.hostname || scan?.domain || scan?.host || 'Unknown site';
}

function getVerdict(scan) {
  const raw = typeof scan?.verdict === 'string' ? scan.verdict.toLowerCase().trim() : '';
  if (raw === 'safe' || raw === 'suspicious' || raw === 'threat') {
    return raw;
  }
  return 'unknown';
}

function getConfidence(scan) {
  if (typeof scan?.confidence === 'number' && !Number.isNaN(scan.confidence)) {
    return scan.confidence;
  }
  const verdict = getVerdict(scan);
  const probs = scan?.probabilities;
  if (probs && typeof probs === 'object' && typeof probs[verdict] === 'number') {
    return probs[verdict];
  }
  return null;
}

function getProbabilities(scan) {
  if (scan?.probabilities && typeof scan.probabilities === 'object') {
    return scan.probabilities;
  }
  return {};
}

function getReasons(scan) {
  if (Array.isArray(scan?.topReasons)) return scan.topReasons;
  if (Array.isArray(scan?.reasons)) return scan.reasons;
  return [];
}

function extractExplanationText(scan, explainResponse) {
  if (explainResponse && typeof explainResponse === 'object') {
    if (typeof explainResponse.explanation === 'string' && explainResponse.explanation.trim()) {
      return explainResponse.explanation.trim();
    }
    if (typeof explainResponse.text === 'string' && explainResponse.text.trim()) {
      return explainResponse.text.trim();
    }
  }
  if (scan && typeof scan === 'object') {
    if (typeof scan.explanation === 'string' && scan.explanation.trim()) {
      return scan.explanation.trim();
    }
    if (typeof scan.aiExplanation === 'string' && scan.aiExplanation.trim()) {
      return scan.aiExplanation.trim();
    }
  }
  return '';
}

function getTimestamp(scan) {
  return scan?.scannedAt || scan?.createdAt || scan?.updatedAt || scan?.timestamp || '';
}

export default function ScanDetailPage() {
  const { scanId } = useParams();

  const [scan, setScan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [explanation, setExplanation] = useState('');
  const [explanationSource, setExplanationSource] = useState('');
  const [explanationCached, setExplanationCached] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [explainError, setExplainError] = useState(null);

  const [agree, setAgree] = useState(null);
  const [comment, setComment] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [feedbackError, setFeedbackError] = useState(null);
  const [feedbackSaved, setFeedbackSaved] = useState(false);

  const explanationBoxRef = useRef(null);
  const feedbackNoticeRef = useRef(null);
  const explainLockRef = useRef(false);
  const feedbackLockRef = useRef(false);

  const hostnameLabel = scan ? getHostname(scan) : 'Scan details';
  useDocumentTitle(scan ? `${hostnameLabel} — Scan details` : 'Scan details');

  const loadScanDetails = useCallback(async () => {
    if (!scanId) {
      setLoadError({ code: API_ERROR_CODES.NOT_FOUND, message: 'No scan ID was provided.' });
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);
    setExplainError(null);

    try {
      const rawData = await getScan(scanId);
      const parsedScan = unwrapScanData(rawData);

      if (!parsedScan || (!parsedScan.hostname && !parsedScan.domain && !parsedScan.verdict && !parsedScan._id && !parsedScan.id)) {
        setLoadError({
          code: API_ERROR_CODES.NOT_FOUND,
          message: "We couldn't find that scan.",
        });
        setScan(null);
      } else {
        setScan(parsedScan);
        setExplanation(extractExplanationText(parsedScan, null));
        setExplanationSource(parsedScan.explanationSource || '');
        setExplanationCached(false);
        if (parsedScan.feedback && typeof parsedScan.feedback === 'object') {
          if (typeof parsedScan.feedback.agree === 'boolean') {
            setAgree(parsedScan.feedback.agree);
          }
          if (typeof parsedScan.feedback.comment === 'string') {
            setComment(parsedScan.feedback.comment);
          }
        }
      }
    } catch (err) {
      const code = err?.code || API_ERROR_CODES.INTERNAL_ERROR;
      const status = err?.status || 0;
      if (status === 404 || code === API_ERROR_CODES.NOT_FOUND) {
        setLoadError({
          code: API_ERROR_CODES.NOT_FOUND,
          message: "We couldn't find that scan. It may have been removed or belongs to another account.",
        });
      } else if (code === API_ERROR_CODES.NETWORK) {
        setLoadError({
          code: API_ERROR_CODES.NETWORK,
          message: err.message || "Can't reach the server. Check your connection and try again.",
        });
      } else {
        setLoadError({
          code,
          message: "We couldn't load this scan right now. Please try again in a moment.",
        });
      }
      setScan(null);
    } finally {
      setLoading(false);
    }
  }, [scanId]);

  useEffect(() => {
    loadScanDetails();
  }, [loadScanDetails]);

  const handleExplain = async () => {
    if (!scanId || explaining || explainLockRef.current) return;

    explainLockRef.current = true;
    setExplaining(true);
    setExplainError(null);

    try {
      const res = await explainScan(scanId);
      const text = extractExplanationText(scan, res);
      if (text) {
        setExplanation(text);
        setExplanationSource(res?.generatedBy || '');
        setExplanationCached(Boolean(res?.cached));
        window.requestAnimationFrame(() => {
          explanationBoxRef.current?.focus();
        });
      } else {
        setExplainError('No plain-English explanation was returned. Please try again.');
      }
    } catch (err) {
      const code = err?.code || API_ERROR_CODES.INTERNAL_ERROR;
      if (code === API_ERROR_CODES.NETWORK) {
        setExplainError(err.message || "Can't reach the server. Check your connection and try again.");
      } else if (code === API_ERROR_CODES.RATE_LIMITED) {
        setExplainError('Too many explanation requests right now. Please wait a minute and try again.');
      } else {
        setExplainError('Could not write a plain-English explanation right now. Please try again.');
      }
    } finally {
      explainLockRef.current = false;
      setExplaining(false);
    }
  };

  const handleFeedbackSubmit = async (e) => {
  e.preventDefault();
  if (!scanId || submittingFeedback || feedbackLockRef.current) return;

  if (agree === null) {
    setFeedbackError('Choose whether you agree or disagree with this verdict first.');
    return;
  }

  feedbackLockRef.current = true;
  setSubmittingFeedback(true);
  setFeedbackError(null);
  setFeedbackSaved(false);

  try {
    await sendFeedback(scanId, agree, comment);
    setComment(''); // Clears the feedback field after saving
    setFeedbackSaved(true);
    window.requestAnimationFrame(() => {
      feedbackNoticeRef.current?.focus();
    });
  } catch (err) {
    const code = err?.code || API_ERROR_CODES.INTERNAL_ERROR;
    if (code === API_ERROR_CODES.NETWORK) {
      setFeedbackError(err.message || "Can't reach the server. Check your connection and try again.");
    } else {
      setFeedbackError('Could not save your feedback right now. Please try again.');
    }
  } finally {
    feedbackLockRef.current = false;
    setSubmittingFeedback(false);
  }
};
  const verdict = scan ? getVerdict(scan) : 'unknown';
  const confidence = scan ? getConfidence(scan) : null;
  const confidenceLabel =
    confidence === null
      ? ''
      : confidence >= 0.8
        ? 'High confidence'
        : confidence >= 0.6
          ? 'Medium confidence'
          : 'Low confidence';
  const probabilities = scan ? getProbabilities(scan) : {};
  const reasons = scan ? getReasons(scan) : [];
  const hostname = scan ? getHostname(scan) : 'Scan details';
  const dateInfo = scan ? formatDate(getTimestamp(scan)) : null;

  return (
    <section className="scan-detail" aria-labelledby="scan-detail-heading">
      <div className="container scan-detail__container">
        <div className="scan-detail__top-nav">
          <Link to="/dashboard" className="btn btn--secondary scan-detail__back-link">
            <ArrowLeft size={18} aria-hidden="true" />
            <span>Back to scans</span>
          </Link>
        </div>

        {loading && (
          <div className="scan-detail__loading">
            <Skeleton variant="card" count={2} label="Loading scan details..." />
          </div>
        )}

        {!loading && loadError && (
          <div className="scan-detail__error-wrap">
            {loadError.code === API_ERROR_CODES.NOT_FOUND ? (
              <EmptyState
                title="Scan not found"
                description={loadError.message}
                actionLabel="Back to your scans"
                actionTo="/dashboard"
              />
            ) : (
              <div className="scan-detail__error-box">
                <Alert variant="error" title="Could not load scan">
                  <p>{loadError.message}</p>
                </Alert>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={loadScanDetails}
                >
                  Try again
                </button>
              </div>
            )}
          </div>
        )}

        {!loading && !loadError && scan && (
          <>
            <header className="scan-detail__header">
              <div className="scan-detail__title-row">
                <h1 id="scan-detail-heading" className="scan-detail__hostname" tabIndex="-1">
                  {hostname}
                </h1>
                <VerdictBadge verdict={verdict} confidence={confidence} size="lg" />
                {scan.uncertain && (
                  <span className="scan-detail__best-guess">Best guess</span>
                )}
              </div>

              {confidence !== null && (
                <p className="scan-detail__confidence">
                  {confidenceLabel}: {formatPercent(confidence)}
                </p>
              )}

              {dateInfo && dateInfo.dateTimeAttr && (
                <p className="scan-detail__timestamp">
                  Checked{' '}
                  <time dateTime={dateInfo.dateTimeAttr} title={dateInfo.full}>
                    {dateInfo.relative}
                  </time>{' '}
                  ({dateInfo.full})
                </p>
              )}
            </header>

            {scan.uncertain && (
              <Alert variant="info" title="Not sure about this one">
                <p>The model&apos;s confidence is below 60%, so treat this result as a hint, not a verdict.</p>
              </Alert>
            )}

            <div className="scan-detail__grid">
              <section className="scan-detail__card" aria-labelledby="breakdown-heading">
                <h2 id="breakdown-heading" className="scan-detail__card-title">
                  Score breakdown
                </h2>
                <p className="scan-detail__card-help">
                  How strongly the model matched each privacy category from the browser signals seen.
                </p>
                <ProbabilityBars probabilities={probabilities} />
              </section>

              <section className="scan-detail__card" aria-labelledby="reasons-heading">
                <h2 id="reasons-heading" className="scan-detail__card-title">
                  What we noticed
                </h2>
                <p className="scan-detail__card-help">
                  Browser activity measured on this website hostname.
                </p>
                <ReasonList reasons={reasons} />
              </section>
            </div>

            <section className="scan-detail__card scan-detail__explain-card" aria-labelledby="explain-heading">
              <div className="scan-detail__explain-head">
                <div>
                  <h2 id="explain-heading" className="scan-detail__card-title">
                    Plain-English explanation
                  </h2>
                  <p className="scan-detail__card-help">
                    A short summary of what these privacy signals can mean in everyday terms.
                  </p>
                </div>

                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={handleExplain}
                  disabled={explaining}
                >
                  {explaining ? (
                    <>
                      <Spinner label="Writing explanation" />
                      <span>Writing explanation...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={18} aria-hidden="true" />
                      <span>{explanation ? 'Refresh explanation' : 'Explain in plain words'}</span>
                    </>
                  )}
                </button>
              </div>

              {explainError && (
                <Alert variant="error">
                  <p>{explainError}</p>
                </Alert>
              )}

              {explanation ? (
                <div
                  ref={explanationBoxRef}
                  tabIndex="-1"
                  className="scan-detail__explanation-box"
                  aria-label="Plain-English explanation"
                >
                  <p className="scan-detail__explanation-text">{explanation}</p>
                  {explanationSource === 'gemini' && (
                    <p className="scan-detail__explanation-caption">
                      Written by an AI assistant from the model&apos;s reasons. It cannot change the verdict.
                    </p>
                  )}
                  {explanationSource === 'template' && (
                    <p className="scan-detail__explanation-caption">
                      Standard explanation (AI assistant unavailable right now).
                    </p>
                  )}
                  {explanationCached && (
                    <p className="scan-detail__explanation-caption">Cached explanation.</p>
                  )}
                  <p className="scan-detail__disclaimer">
                    Estimates from a student project can be wrong. Use your own judgment on sensitive sites.
                  </p>
                </div>
              ) : (
                !explaining && (
                  <p className="scan-detail__muted-note">
                    Select &ldquo;Explain in plain words&rdquo; to generate a clear summary for this scan.
                  </p>
                )
              )}
            </section>

            <section className="scan-detail__card scan-detail__feedback-card" aria-labelledby="feedback-heading">
              <h2 id="feedback-heading" className="scan-detail__card-title">
                Does this verdict match what you expected?
              </h2>
              <p className="scan-detail__card-help">
                Your feedback helps check how accurate PrivacyLens is on real websites.
              </p>

              <form onSubmit={handleFeedbackSubmit} className="scan-detail__feedback-form" noValidate>
                <div className="scan-detail__choice-group" role="group" aria-label="Agree or disagree with verdict">
                  <button
                    type="button"
                    aria-pressed={agree === true}
                    onClick={() => {
                      setAgree(true);
                      setFeedbackError(null);
                      setFeedbackSaved(false);
                    }}
                    disabled={submittingFeedback}
                    className={`scan-detail__choice-btn ${agree === true ? 'is-selected' : ''}`}
                  >
                    <ThumbsUp size={18} aria-hidden="true" />
                    <span>Agree</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={agree === false}
                    onClick={() => {
                      setAgree(false);
                      setFeedbackError(null);
                      setFeedbackSaved(false);
                    }}
                    disabled={submittingFeedback}
                    className={`scan-detail__choice-btn ${agree === false ? 'is-selected' : ''}`}
                  >
                    <ThumbsDown size={18} aria-hidden="true" />
                    <span>Disagree</span>
                  </button>
                </div>

                <div className="scan-detail__comment-group">
                  <label htmlFor="feedback-comment" className="scan-detail__comment-label">
                    Optional note (what looked right or off?)
                  </label>
                  <textarea
                    id="feedback-comment"
                    rows="3"
                    maxLength={500}
                    value={comment}
                    onChange={(e) => {
                      setComment(e.target.value);
                      setFeedbackSaved(false);
                    }}
                    disabled={submittingFeedback}
                    placeholder="Example: This is a normal news site I trust."
                    className="scan-detail__textarea"
                  />
                  <p className="scan-detail__comment-counter" aria-live="polite">
                    {comment.length}/500
                  </p>
                </div>

                {feedbackError && (
                  <Alert variant="error">
                    <p>{feedbackError}</p>
                  </Alert>
                )}

                {feedbackSaved && (
                  <div ref={feedbackNoticeRef} tabIndex="-1">
                    <Alert variant="success">
                      <p>
                        <Check size={16} className="scan-detail__inline-icon" aria-hidden="true" />
                        Thanks—your feedback was saved.
                      </p>
                    </Alert>
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn--secondary scan-detail__feedback-submit"
                  disabled={submittingFeedback}
                >
                  {submittingFeedback && <Spinner label="Sending feedback" />}
                  <span>{submittingFeedback ? 'Sending...' : 'Send feedback'}</span>
                </button>
              </form>
            </section>
          </>
        )}
      </div>
    </section>
  );
}
