import { useState, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import { API_ERROR_CODES, API_BASE_URL } from '../services/api';
import AuthCard from '../components/AuthCard';
import TextField from '../components/TextField';
import Alert from '../components/Alert';
import Spinner from '../components/Spinner';
import '../styles/LoginPage.css';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

function validateEmail(value) {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Enter your email address.';
  }
  if (trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) {
    return 'Enter a valid email address, like name@example.com.';
  }
  return '';
}

function validatePassword(value) {
  if (!value) {
    return 'Enter your password.';
  }
  return '';
}

export default function LoginPage() {
  useDocumentTitle('Log in');

  const auth = useAuth();
  const { login } = auth;
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [touched, setTouched] = useState({
    email: false,
    password: false,
  });

  const [errors, setErrors] = useState({
    email: '',
    password: '',
  });

  const initialRouteNotice =
    location.state && typeof location.state.notice === 'string' && location.state.notice.trim()
      ? {
          variant:
            location.state.notice === 'Your session ended. Please log in again.'
              ? 'info'
              : 'info',
          message: location.state.notice.trim(),
        }
      : null;

  const [statusNotice, setStatusNotice] = useState(initialRouteNotice);
  const [serverAlert, setServerAlert] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  const emailInputRef = useRef(null);
  const passwordInputRef = useRef(null);
  const alertRef = useRef(null);

  const destination =
    location.state &&
    location.state.from &&
    typeof location.state.from.pathname === 'string' &&
    location.state.from.pathname !== '/login' &&
    location.state.from.pathname !== '/register'
      ? `${location.state.from.pathname}${location.state.from.search || ''}${location.state.from.hash || ''}`
      : '/dashboard';

  const focusAlertIfNeeded = () => {
    window.requestAnimationFrame(() => {
      alertRef.current?.focus();
    });
  };

  const handleEmailChange = (e) => {
    const nextValue = e.target.value;
    setEmail(nextValue);
    if (serverAlert) {
      setServerAlert(null);
    }
    if (touched.email || errors.email) {
      setErrors((prev) => ({ ...prev, email: validateEmail(nextValue) }));
    }
  };

  const handleEmailBlur = () => {
    setTouched((prev) => ({ ...prev, email: true }));
    setErrors((prev) => ({ ...prev, email: validateEmail(email) }));
  };

  const handlePasswordChange = (e) => {
    const nextValue = e.target.value;
    setPassword(nextValue);
    if (serverAlert) {
      setServerAlert(null);
    }
    if (touched.password || errors.password) {
      setErrors((prev) => ({ ...prev, password: validatePassword(nextValue) }));
    }
  };

  const handlePasswordBlur = () => {
    setTouched((prev) => ({ ...prev, password: true }));
    setErrors((prev) => ({ ...prev, password: validatePassword(password) }));
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    if (submitLockRef.current || isSubmitting) return;

    const credential = credentialResponse?.credential;
    if (!credential) {
      setServerAlert({
        variant: 'error',
        message: 'Google did not return a login token. Please try again.',
      });
      focusAlertIfNeeded();
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setServerAlert(null);
    setStatusNotice(null);

    try {
      const baseUrl = (API_BASE_URL || import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
      const res = await fetch(`${baseUrl}/api/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.token) {
        const message =
          data?.error?.message ||
          (typeof data?.error === 'string' ? data.error : null) ||
          'Google Sign-In failed. Please try again.';
        throw new Error(message);
      }

      if (typeof auth.setSession === 'function') {
        auth.setSession({ token: data.token, user: data.user });
      } else {
        window.localStorage.setItem('token', data.token);
        if (data.user) {
          window.localStorage.setItem('user', JSON.stringify(data.user));
        }
      }

      navigate(destination, { replace: true });
    } catch (err) {
      setServerAlert({
        variant: 'error',
        message: err?.message || 'Could not complete Google Sign-In. Please try again.',
      });
      focusAlertIfNeeded();
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) {
      return;
    }

    setServerAlert(null);
    setStatusNotice(null);
    setTouched({
      email: true,
      password: true,
    });

    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);

    setErrors({
      email: emailError,
      password: passwordError,
    });

    if (emailError) {
      emailInputRef.current?.focus();
      return;
    }
    if (passwordError) {
      passwordInputRef.current?.focus();
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      await login(email.trim(), password);
      navigate(destination, { replace: true });
    } catch (err) {
      const code = err && err.code ? err.code : API_ERROR_CODES.INTERNAL_ERROR;
      const status = err && typeof err.status === 'number' ? err.status : 0;

      if (status === 401 || code === API_ERROR_CODES.UNAUTHORIZED) {
        setServerAlert({
          variant: 'error',
          message: 'Wrong email or password. Check them and try again.',
        });
        focusAlertIfNeeded();
      } else if (status === 429 || code === API_ERROR_CODES.RATE_LIMITED) {
        setServerAlert({
          variant: 'error',
          message: 'Too many failed attempts. Please wait a few minutes and try again.',
        });
        focusAlertIfNeeded();
      } else if (code === API_ERROR_CODES.NETWORK) {
        setServerAlert({
          variant: 'error',
          message: err.message || "Can't reach the server. Check your connection and try again.",
        });
        focusAlertIfNeeded();
      } else if (code === API_ERROR_CODES.STORAGE_UNAVAILABLE) {
        setServerAlert({
          variant: 'error',
          message:
            "Your browser couldn't save your login session. Check your browser storage settings and try again.",
        });
        focusAlertIfNeeded();
      } else {
        setServerAlert({
          variant: 'error',
          message: 'Something went wrong on our side. Please try again in a moment.',
        });
        focusAlertIfNeeded();
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <AuthCard
      title="Log in to PrivacyLens"
      subtitle="View your saved website scans and explanations."
      headingId="login-heading"
      footer={
        <p className="login-page__switch-row">
          New here? <Link to="/register">Create an account</Link>
        </p>
      }
    >
      {statusNotice && (
        <Alert variant={statusNotice.variant}>
          <p>{statusNotice.message}</p>
        </Alert>
      )}

      <form
        className="login-form"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={isSubmitting ? 'true' : 'false'}
      >
        <div className="login-form__fields">
          <TextField
            id="login-email"
            label="Email address"
            type="email"
            value={email}
            onChange={handleEmailChange}
            onBlur={handleEmailBlur}
            error={errors.email}
            autoComplete="email"
            required
            inputMode="email"
            readOnly={isSubmitting}
            inputRef={emailInputRef}
          />

          <TextField
            id="login-password"
            label="Password"
            type="password"
            value={password}
            onChange={handlePasswordChange}
            onBlur={handlePasswordBlur}
            error={errors.password}
            autoComplete="current-password"
            required
            readOnly={isSubmitting}
            inputRef={passwordInputRef}
          />
        </div>

        {serverAlert && (
          <Alert variant={serverAlert.variant} alertRef={alertRef}>
            <p>{serverAlert.message}</p>
          </Alert>
        )}

        <button
          type="submit"
          className="btn btn--primary btn--lg login-form__submit"
          disabled={isSubmitting}
        >
          {isSubmitting && <Spinner label="Logging in" />}
          <span>{isSubmitting ? 'Logging in...' : 'Log in'}</span>
        </button>
      </form>

      {GOOGLE_CLIENT_ID && (
        <div className="login-form__google" style={{ marginTop: '1rem', display: 'flex', justifyContent: 'center' }}>
          <GoogleLogin
            onSuccess={handleGoogleSuccess}
            onError={() => {
              setServerAlert({
                variant: 'error',
                message: 'Google Sign-In was cancelled or failed.',
              });
              focusAlertIfNeeded();
            }}
          />
        </div>
      )}
    </AuthCard>
  );
}